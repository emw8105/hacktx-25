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
import aiofiles
import asyncio
from datetime import datetime
import yt_dlp as ytdlp
from utils import _run_cmd, process_upload, save_bytes_snapshot, fetch_url_bytes as _fetch_url_bytes, write_bytes_sync
from gemini import gemini_analyze_image

# Simple in-memory catalog for demo; replace with DB in production
# contains Youtube livestream links AND youtube videos
VIDEOS = [
    {"id": "iss", "name": "ISS Livestream", "source": "https://www.youtube.com/watch?v=yf5cEJULZXk", "type": "stream"},
    {"id": "juno-probe", "name": "Juno Jupiter Stream", "source": "https://www.youtube.com/watch?v=gpXnp-YtN9Q", "type": "stream"},
    {"id": "mars-2020", "name": "Mars Live Stream", "source": "https://www.youtube.com/watch?v=8sy2XXk_UwQ", "type": "stream"},
    {"id": "mars-asteroid", "name": "Mars Asteroid Collision Stream", "source": "https://www.youtube.com/watch?v=5HfKfMsMp3E", "type": "stream"},
    {"id": "meteor-shower", "name": "October Draconids Meteor Shower Stream", "source": "https://www.youtube.com/watch?v=w9MAeay2ZzU", "type": "stream"},
    {"id": "ut-telescope", "name": "UT Telescope", "source": "https://www.youtube.com/watch?v=EXAMPLE", "type": "video"}, # we'll replace this later
    {"id": "space-journey", "name": "Space Journey", "source": "https://www.youtube.com/watch?v=IWVJq-4zW24", "type": "video"}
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


def resolve_and_capture_sync(source_input: str, source_type: str, offset_seconds: int = 3):
    """Synchronous helper that resolves a source (YouTube URL or local path) and returns JPG bytes.

    This function performs blocking work (yt-dlp, ffmpeg, requests) and is intended to run
    in a thread executor via `run_in_executor` from async code.
    Returns raw JPEG bytes on success, or raises an exception on failure.
    """
    # 1) local uploaded video
    if source_type in ("upload", "video") and os.path.exists(source_input):
        jpg_path = capture_frame_from_video(source_input, seconds=offset_seconds)
        try:
            with open(jpg_path, "rb") as f:
                data = f.read()
        finally:
            try:
                os.remove(jpg_path)
            except Exception:
                pass
        return data

    # 2) otherwise assume a YouTube URL or other remote stream; use yt-dlp to inspect
    info = None
    try:
        with ytdlp.YoutubeDL({"quiet": True, "no_warnings": True, "format": "best"}) as ydl:
            info = ydl.extract_info(source_input, download=False)
    except Exception as e:
        # if we can't extract info, try to treat input as a direct URL for ffmpeg
        info = None

    is_live = False
    direct_url = None
    thumbnail = None
    if info:
        is_live = bool(info.get("is_live", False))
        thumbnail = info.get("thumbnail")
        if "url" in info and info.get("url"):
            direct_url = info.get("url")
        elif "formats" in info and len(info.get("formats", [])) > 0:
            for fmt in reversed(info.get("formats", [])):
                if fmt.get("url"):
                    direct_url = fmt.get("url")
                    break

    # If we have a direct URL (progressive or HLS/DASH), try capturing with ffmpeg
    if direct_url:
        try:
            seconds = 0 if is_live else offset_seconds
            jpg_path = capture_frame_from_video(direct_url, seconds=seconds)
            try:
                with open(jpg_path, "rb") as f:
                    data = f.read()
            finally:
                try:
                    os.remove(jpg_path)
                except Exception:
                    pass
            return data
        except Exception:
            # fall through to thumbnail fallback below
            pass

    # Thumbnail fallback (try to fetch thumbnail URL if available)
    thumb = thumbnail
    if thumb:
        try:
            import requests
            r = requests.get(thumb, timeout=10)
            if r.status_code == 200:
                return r.content
        except Exception:
            pass

    # As a last-ditch attempt, try treating the input itself as a direct URL for ffmpeg
    try:
        jpg_path = capture_frame_from_video(source_input, seconds=0)
        try:
            with open(jpg_path, "rb") as f:
                data = f.read()
        finally:
            try:
                os.remove(jpg_path)
            except Exception:
                pass
        return data
    except Exception as e:
        raise RuntimeError(f"could not capture frame: {e}")


async def resolve_and_capture(source_input: str, source_type: str, offset_seconds: int = 3):
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, resolve_and_capture_sync, source_input, source_type, offset_seconds)


def capture_frame_from_video(path: str, seconds: int = 3) -> str:
    """Capture a single JPG frame from a video file at given second offset using ffmpeg.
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


@app.get("/videos", response_model=List[StreamInfo])
async def list_videos():
    """Return the catalog of available YouTube links."""
    return VIDEOS


@app.get("/snapshot/stream/{stream_id}")
async def snapshot_stream(stream_id: str):
    """Return a single JPEG frame from the current livestream. Requires `yt-dlp` and `ffmpeg`.

    If the tools are not available or an error occurs, an error JSON will be returned.
    """
    stream = next((s for s in VIDEOS if s["id"] == stream_id), None)
    if not stream:
        raise HTTPException(status_code=404, detail="stream not found")
    try:
        data = await resolve_and_capture(stream["source"], stream.get("type", "stream"), offset_seconds=0)
        # save in background and return bytes directly
        try:
            asyncio.create_task(save_bytes_snapshot(stream_id, data))
        except Exception:
            pass
        return Response(content=data, media_type="image/jpeg")
    except HTTPException as e:
        # If ffmpeg isn't available, try to fall back to the video's thumbnail (if yt-dlp provides one).
        detail = str(e.detail)
        if "ffmpeg not found" in detail or "ffmpeg" in detail:
            try:

                ydl_opts = {"quiet": True, "no_warnings": True, "format": "best"}
                with ytdlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(stream["source"], download=False)
                thumb = info.get("thumbnail")
                if thumb:
                    data = await _fetch_url_bytes(thumb)
                    if data:
                        # async save to keep real-time logic uninterrupted
                        try:
                            asyncio.create_task(save_bytes_snapshot(stream_id, data))
                        except Exception:
                            loop = asyncio.get_running_loop()
                            try:
                                ts = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
                                fname = f"{stream_id}_{ts}.jpg"
                                path = os.path.join("snapshots", fname)
                                print("saving snapshot to", path)
                                loop.run_in_executor(None, write_bytes_sync, path, data)
                            except Exception:
                                pass
                        return Response(content=data, media_type="image/jpeg")
            except Exception:
                pass
        raise


# @app.post("/upload")
# async def upload_video(file: UploadFile = File(...), background_tasks: BackgroundTasks = None):
#     """Save the uploaded video and schedule background processing (BackgroundTasks by default)."""
#     file_id = f"{uuid.uuid4().hex}_{file.filename}"
#     path = os.path.join(UPLOAD_DIR, file_id)
#     with open(path, "wb") as f:
#         content = await file.read()
#         f.write(content)

#     if background_tasks is not None:
#         background_tasks.add_task(process_upload, path, file.filename)
#         return {"status": "processing_in_background", "file": file_id}
#     else:
#         # fallback: run synchronously (not recommended for production)
#         process_upload(path, file.filename)
#         return {"status": "processed_synchronously", "file": file_id}


# @app.get("/download/{filename}")
# async def download_video(filename: str):
#     path = os.path.join(UPLOAD_DIR, filename)
#     if not os.path.exists(path):
#         return JSONResponse(status_code=404, content={"error": "not found"})
#     return FileResponse(path, filename=filename)


@app.websocket("/ws/session/{session_id}")
async def session_driver(websocket: WebSocket, session_id: str):
    """Main session driver that:
      1. accepts a client websocket
      2. expects an initial message with {type: 'start', source: 'stream'|'video'|'upload', id: '<id>', prompt: '<text>'}
      3. drives periodic captures, saves snapshots, calls gemini stub, calls lyria stub and forwards status/audio
    """
    await websocket.accept()
    try:
        msg = await websocket.receive_json()
        if not isinstance(msg, dict) or msg.get("type") != "start":
            await websocket.send_json({"error": "expected start message"})
            await websocket.close()
            return

        source = msg.get("source")
        source_id = msg.get("id")
        user_prompt = msg.get("prompt", "")

        # resolve a canonical path_or_url to feed into the capture helper
        path_or_url = None
        if source == "stream":
            stream = next((s for s in VIDEOS if s["id"] == source_id), None)
            if not stream:
                await websocket.send_json({"error": "stream not found"})
                await websocket.close()
                return
            path_or_url = stream["source"]
        elif source == "video":
            # video refers to an uploaded filename
            path = os.path.join(UPLOAD_DIR, source_id)
            if not os.path.exists(path):
                await websocket.send_json({"error": "video not found"})
                await websocket.close()
                return
            path_or_url = path
        elif source == "upload":
            # same as video for now
            path = os.path.join(UPLOAD_DIR, source_id)
            if not os.path.exists(path):
                await websocket.send_json({"error": "upload not found"})
                await websocket.close()
                return
            path_or_url = path
        else:
            await websocket.send_json({"error": "unknown source"})
            await websocket.close()
            return

        await websocket.send_json({"status": "session_started", "session_id": session_id})

        interval = 15.0
        while True:
            # 1) capture frame (offload blocking work)
            try:
                data = await resolve_and_capture(path_or_url, source, offset_seconds=3)
            except Exception as e:
                # fallback: try to fetch thumbnail via yt-dlp and return bytes
                try:
                    with ytdlp.YoutubeDL({"quiet": True}) as ydl:
                        info = ydl.extract_info(path_or_url, download=False)
                    thumb = info.get("thumbnail")
                    if thumb:
                        data = await _fetch_url_bytes(thumb)
                        if data:
                            # save in background
                            try:
                                asyncio.create_task(save_bytes_snapshot(session_id, data))
                            except Exception:
                                pass
                            await websocket.send_json({"status": "snapshot_sent", "method": "thumbnail"})
                            # ask gemini and lyria (stubs)
                            prompt = await gemini_analyze_image(data, user_prompt)
                            # audio = await lyria_generate_audio_stub(prompt)
                            # send a lightweight update (not raw audio streaming for now)
                            await websocket.send_json({"status": "audio_ready", "prompt": prompt})
                            await asyncio.sleep(interval)
                            continue
                except Exception:
                    await websocket.send_json({"error": f"capture failed: {e}"})
                    await asyncio.sleep(interval)
                    continue

            # if we got bytes (data) from resolve_and_capture, proceed

            # 2) save snapshot asynchronously
            try:
                asyncio.create_task(save_bytes_snapshot(session_id, data))
            except Exception:
                pass

            # 3) send snapshot (in-memory) to Gemini stub to synthesize a Lyria prompt
            prompt = await gemini_analyze_image(data, user_prompt)

            # 4) ask Lyria stub to generate an audio chunk (simulated)
            # audio_bytes = await lyria_generate_audio_stub(prompt)

            # 5) send status update to client; in a real app we'd stream audio frames
            await websocket.send_json({"status": "snapshot_processed", "prompt": prompt})

            # optional: send a tiny ping to keep WS alive
            await websocket.send_json({"status": "heartbeat"})

            await asyncio.sleep(interval)

    except WebSocketDisconnect:
        print(f"session ws disconnected {session_id}")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
