from fastapi import FastAPI, UploadFile, File, WebSocket, WebSocketDisconnect, BackgroundTasks, HTTPException
from fastapi.responses import JSONResponse, FileResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import uuid
import os
import tempfile
import subprocess
import shlex
from pathlib import Path
import shutil
import uvicorn

# Simple in-memory catalog for demo; replace with DB in production
STREAMS = [
    {"id": "iss", "name": "ISS Livestream", "source": "https://www.youtube.com/watch?v=yf5cEJULZXk"},
    {"id": "juno-probe", "name": "Juno Crashland Stream", "source": "https://www.youtube.com/watch?v=gpXnp-YtN9Q"},
    {"id": "mars-asteroid", "name": "Mars Asteroid Collision Stream", "source": "https://www.youtube.com/watch?v=5HfKfMsMp3E"},
    {"id": "meteor-shower", "name": "October Draconids Meteor Shower Stream", "source": "https://www.youtube.com/watch?v=w9MAeay2ZzU"},
    {"id": "ut-telescope", "name": "UT Telescope", "source": "https://www.youtube.com/watch?v=EXAMPLE"}, # we'll replace this later
    {"id": "space-journey", "name": "Space Journey", "source": "https://www.youtube.com/watch?v=IWVJq-4zW24"}
]

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="HackTX-25 Celestial Audio Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class StreamInfo(BaseModel):
    id: str
    name: str
    source: str


# function to run shell commands for ffmpeg/yt-dlp
def _run_cmd(cmd: str, timeout: int = 10) -> subprocess.CompletedProcess:
    """Run a shell command and return CompletedProcess. Raises subprocess.CalledProcessError on failure."""
    parts = shlex.split(cmd)
    return subprocess.run(parts, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout)


def capture_frame_from_video(path: str, seconds: int = 3) -> str:
    """Capture a single JPG frame from a local video file at given second offset using ffmpeg.
    Returns the path to the generated JPEG file. Raises HTTPException if ffmpeg fails or not present.
    """
    ffmpeg = "ffmpeg"

    if shutil.which(ffmpeg) is None:
        raise HTTPException(status_code=500, detail="ffmpeg not found in PATH; please install ffmpeg and ensure it's on PATH")
    
    out_fd, out_path = tempfile.mkstemp(suffix=".jpg")
    os.close(out_fd)
    cmd = f'{ffmpeg} -ss {seconds} -i "{path}" -frames:v 1 -q:v 2 "{out_path}" -y'
    try:
        res = _run_cmd(cmd, timeout=20)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ffmpeg execution failed: {e}")
    if res.returncode != 0:
        raise HTTPException(status_code=500, detail=f"ffmpeg error: {res.stderr.decode(errors='ignore')}")
    return out_path


def capture_frame_from_youtube(youtube_url: str) -> str:
    """Attempt to capture a single frame from a YouTube livestream URL.
    Strategy:
      1. Use yt-dlp to get a streaming direct URL (yt-dlp -g)
      2. Use ffmpeg to capture a single frame from that URL
    This requires `yt-dlp` and `ffmpeg` to be installed on the host. If either is missing or the
    commands fail, an HTTPException is raised.
    """

    try:
        import yt_dlp as ytdlp
    except Exception:
        raise HTTPException(status_code=500, detail="yt-dlp Python module not installed; please `pip install yt-dlp` in your environment")

    ydl_opts = {"quiet": True, "no_warnings": True, "format": "best"}
    with ytdlp.YoutubeDL(ydl_opts) as ydl:
        try:
            info = ydl.extract_info(youtube_url, download=False)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"yt-dlp extraction failed: {e}")

    # Try to find a direct URL to the best video format
    url = None
    if "url" in info:
        url = info["url"]
    elif "formats" in info and len(info["formats"]) > 0:
        for fmt in reversed(info["formats"]):
            if fmt.get("url"):
                url = fmt.get("url")
                break

    if not url:
        raise HTTPException(status_code=500, detail="Could not resolve a direct stream URL from yt-dlp info")

    # now capture a frame with ffmpeg from the direct url
    return capture_frame_from_video(url, seconds=0)


@app.get("/streams", response_model=List[StreamInfo])
async def list_streams():
    """Return the catalog of available livestreams (YouTube links)."""
    return STREAMS


@app.get("/videos")
async def list_videos():
    files = [f for f in os.listdir(UPLOAD_DIR) if os.path.isfile(os.path.join(UPLOAD_DIR, f))]
    return JSONResponse(content={"videos": files})


@app.post("/upload")
async def upload_video(file: UploadFile = File(...), background_tasks: BackgroundTasks = None):
    """Save the uploaded video and schedule background processing (BackgroundTasks by default)."""
    file_id = f"{uuid.uuid4().hex}_{file.filename}"
    path = os.path.join(UPLOAD_DIR, file_id)
    with open(path, "wb") as f:
        content = await file.read()
        f.write(content)

    # schedule background processing (uses local task function)
    from .tasks import process_upload

    if background_tasks is not None:
        background_tasks.add_task(process_upload, path, file.filename)
        return {"status": "processing_in_background", "file": file_id}
    else:
        # fallback: run synchronously (not recommended for production)
        process_upload(path, file.filename)
        return {"status": "processed_synchronously", "file": file_id}

@app.websocket("/ws/audio/{session_id}")
async def websocket_audio_endpoint(websocket: WebSocket, session_id: str):
    await websocket.accept()
    try:
        await websocket.send_json({"message": "connected", "session_id": session_id})
        while True:
            data = await websocket.receive_json()
            # Expecting {'type': 'prompt', 'text': '...'} or {'type': 'control', ...}
            if data.get("type") == "prompt":
                # In a real setup, forward prompt to Lyria RealTime and stream audio back
                await websocket.send_json({"message": "prompt_received", "text": data.get("text")})
            else:
                await websocket.send_json({"message": "unknown", "data": data})
    except WebSocketDisconnect:
        print(f"ws disconnected {session_id}")


@app.get("/snapshot/stream/{stream_id}")
async def snapshot_stream(stream_id: str):
    """Return a single JPEG frame from the current livestream. Requires `yt-dlp` and `ffmpeg`.

    If the tools are not available or an error occurs, an error JSON will be returned.
    """
    stream = next((s for s in STREAMS if s["id"] == stream_id), None)
    if not stream:
        raise HTTPException(status_code=404, detail="stream not found")
    try:
        jpg_path = capture_frame_from_youtube(stream["source"])
        return FileResponse(jpg_path, media_type="image/jpeg", filename=Path(jpg_path).name)
    except HTTPException as e:
        # If ffmpeg isn't available, try to fall back to the video's thumbnail (if yt-dlp provides one).
        detail = str(e.detail)
        if "ffmpeg not found" in detail or "ffmpeg" in detail:
            try:
                # Use yt_dlp to get thumbnail URL
                import yt_dlp as ytdlp
                import requests

                ydl_opts = {"quiet": True, "no_warnings": True, "format": "best"}
                with ytdlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(stream["source"], download=False)
                thumb = info.get("thumbnail")
                if thumb:
                    r = requests.get(thumb, timeout=10)
                    if r.status_code == 200:
                        # download image to /snapshots, create snapshots dir if not exists
                        # use a UTC timestamp in the filename so names are unique and ordered
                        os.makedirs("snapshots", exist_ok=True)
                        from datetime import datetime
                        ts = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
                        filename = f"{stream_id}_{ts}.jpg"
                        path = os.path.join("snapshots", filename)
                        with open(path, "wb") as f:
                            f.write(r.content)
                            f.flush()
                        return Response(content=r.content, media_type=r.headers.get("Content-Type", "image/jpeg"))
            except Exception:
                pass
        # re-raise the original exception if fallback failed
        raise


@app.get("/snapshot/video/{filename}")
async def snapshot_video(filename: str):
    """Return a single JPEG frame from an uploaded video (3s offset)."""
    path = os.path.join(UPLOAD_DIR, filename)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="video not found")
    jpg_path = capture_frame_from_video(path, seconds=3)
    return FileResponse(jpg_path, media_type="image/jpeg", filename=Path(jpg_path).name)


@app.get("/download/{filename}")
async def download_video(filename: str):
    path = os.path.join(UPLOAD_DIR, filename)
    if not os.path.exists(path):
        return JSONResponse(status_code=404, content={"error": "not found"})
    return FileResponse(path, filename=filename)


if __name__ == "__main__":
    # Allow running the server with: python main.py
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
