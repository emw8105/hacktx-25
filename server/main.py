from fastapi import FastAPI, UploadFile, File, WebSocket, WebSocketDisconnect, BackgroundTasks, HTTPException
from fastapi.responses import JSONResponse, FileResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import uuid
import os
import tempfile
from pathlib import Path
import shutil
import uvicorn
import asyncio
from datetime import datetime
import yt_dlp as ytdlp
import imageio_ffmpeg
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
    type: Optional[str] = None

    
def resolve_ffmpeg_path() -> str:
    """Return the ffmpeg executable from imageio-ffmpeg (pip-provided)."""
    exepath = imageio_ffmpeg.get_ffmpeg_exe()
    if not exepath or not os.path.exists(exepath):
        raise HTTPException(status_code=500, detail="ffmpeg not available from imageio-ffmpeg; run 'pip install imageio-ffmpeg'.")
    return exepath


def resolve_and_capture_sync(source_input: str, source_type: str, offset_seconds: Optional[int] = None):
    """Synchronous helper that resolves a source (YouTube URL or local path) and returns JPG bytes.

    This function performs blocking work (yt-dlp, ffmpeg, requests) and is intended to run
    in a thread executor via `run_in_executor` from async code.
    Returns raw JPEG bytes on success, or raises an exception on failure.
    """
    # 1) local uploaded video
    if source_type in ("upload", "video") and os.path.exists(source_input):
        seconds = offset_seconds if (offset_seconds is not None) else 5
        jpg_path = capture_frame_from_video(source_input, seconds=seconds, input_seek=True)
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
    chosen_fmt = None
    http_headers = None
    thumbnail = None
    if info:
        is_live = bool(info.get("is_live", False))
        thumbnail = info.get("thumbnail")
        http_headers = info.get("http_headers") or None
        fmts = info.get("formats", []) or []
        if not is_live:
            # Prefer progressive formats for reliable input-seek: has both audio and video, http(s) protocol
            progressive = [
                f for f in fmts
                if f.get("url")
                and f.get("vcodec") and f.get("vcodec") != "none"
                and f.get("acodec") and f.get("acodec") != "none"
                and (f.get("protocol") in ("https", "http") or str(f.get("url")).startswith(("https://", "http://")))
                and (f.get("ext") in ("mp4", "webm"))
            ]
            # sort by height/bitrate descending
            progressive.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0), reverse=True)
            if progressive:
                chosen_fmt = progressive[0]
                direct_url = chosen_fmt.get("url")
            else:
                # fallback: pick any video-carrying format
                for fmt in reversed(fmts):
                    if fmt.get("url") and fmt.get("vcodec") and fmt.get("vcodec") != "none":
                        chosen_fmt = fmt
                        direct_url = fmt.get("url")
                        break
        else:
            # Live: prefer HLS (m3u8)
            hls = [
                f for f in fmts
                if f.get("url") and ("m3u8" in (f.get("protocol") or "") or str(f.get("url")).lower().endswith(".m3u8"))
            ]
            # pick mid range by height to avoid super high bitrate
            hls.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0))
            if hls:
                mid = len(hls) // 2
                chosen_fmt = hls[mid]
                direct_url = chosen_fmt.get("url")
            else:
                # fallback to any available url
                for fmt in reversed(fmts):
                    if fmt.get("url"):
                        chosen_fmt = fmt
                        direct_url = fmt.get("url")
                        break
        # Some formats carry their own headers
        if chosen_fmt and not http_headers:
            http_headers = chosen_fmt.get("http_headers")

    # If we have a direct URL (progressive or HLS/DASH), try capturing with ffmpeg
    if direct_url:
        try:
            # Decide seeking mode: for live or HLS/DASH, avoid input-seek; use output-seek (or no seek for live)
            fmt_protocol = (chosen_fmt or {}).get("protocol", "") if chosen_fmt else ""
            url_lower = direct_url.lower()
            is_hls_or_dash = ("m3u8" in fmt_protocol) or ("dash" in fmt_protocol) or url_lower.endswith(".m3u8") or ("dash" in url_lower)
            if is_live:
                # capture current frame; no seek flag
                jpg_path = capture_frame_from_video(direct_url, seconds=None, input_seek=True, headers=http_headers)
            else:
                # for videos: default 5s; choose input vs output seek based on container
                seconds = offset_seconds if (offset_seconds is not None) else 5 if source_type in ("upload", "video") else 3
                input_seek = not is_hls_or_dash  # use output seek for HLS/DASH
                jpg_path = capture_frame_from_video(direct_url, seconds=seconds, input_seek=input_seek, headers=http_headers)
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
            # Fallback: download a short 7s clip locally with ffmpeg and then capture at 5s
            try:
                fd, clip_path = tempfile.mkstemp(suffix=".ts")
                os.close(fd)
                # Build header args similar to capture function
                header_args = ""
                if http_headers:
                    try:
                        header_lines = [f"{k}: {v}" for k, v in http_headers.items()]
                        header_blob = "\\r\\n".join(header_lines)
                        header_args = f' -headers "{header_blob}"'
                    except Exception:
                        header_args = ""
                # Build copy command with protocol whitelist for HLS/DASH
                ffmpeg_bin = resolve_ffmpeg_path()
                copy_args = [ffmpeg_bin, "-hide_banner", "-loglevel", "error", "-nostdin"]
                if http_headers:
                    try:
                        header_lines = [f"{k}: {v}" for k, v in (http_headers or {}).items()]
                        header_blob = "\r\n".join(header_lines)
                        copy_args += ["-headers", header_blob]
                    except Exception:
                        pass
                copy_args += [
                    "-protocol_whitelist", "file,http,https,tcp,tls,crypto",
                    "-i", direct_url,
                    "-t", "7",
                    "-c", "copy",
                    clip_path,
                    "-y",
                ]
                res = _run_cmd(copy_args, timeout=30)
                if res.returncode == 0 and os.path.exists(clip_path):
                    # capture at 5s from local clip
                    jpg_path = capture_frame_from_video(clip_path, seconds=5, input_seek=True)
                    try:
                        with open(jpg_path, "rb") as f:
                            data = f.read()
                    finally:
                        try:
                            os.remove(jpg_path)
                        except Exception:
                            pass
                        try:
                            os.remove(clip_path)
                        except Exception:
                            pass
                    return data
                else:
                    try:
                        os.remove(clip_path)
                    except Exception:
                        pass
            except Exception:
                # fall through to last-ditch attempt below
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


async def resolve_and_capture(source_input: str, source_type: str, offset_seconds: Optional[int] = None):
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, resolve_and_capture_sync, source_input, source_type, offset_seconds)


def capture_frame_from_video(path: str, seconds: Optional[int] = 3, input_seek: bool = True, headers: Optional[dict] = None) -> str:
    """Capture a single JPG frame from a video file at given second offset using ffmpeg.
    Returns the path to the generated JPEG file. Raises HTTPException if ffmpeg fails or not present.
    """
    ffmpeg = resolve_ffmpeg_path()
    
    out_fd, out_path = tempfile.mkstemp(suffix=".jpg")
    os.close(out_fd)
    # Build ffmpeg args list to avoid Windows quoting issues
    args = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin"]
    if headers:
        try:
            header_lines = [f"{k}: {v}" for k, v in headers.items()]
            header_blob = "\r\n".join(header_lines)
            args += ["-headers", header_blob]
        except Exception:
            pass

    if seconds is None or (isinstance(seconds, (int, float)) and seconds <= 0):
        # no seek, capture current
        args += ["-i", path, "-frames:v", "1", "-q:v", "2", out_path, "-y"]
    else:
        if input_seek:
            # fast seek for progressive inputs
            args += ["-ss", str(seconds), "-i", path, "-frames:v", "1", "-q:v", "2", out_path, "-y"]
        else:
            # output seek for HLS/DASH
            args += ["-i", path, "-ss", str(seconds), "-frames:v", "1", "-q:v", "2", out_path, "-y"]
    try:
        res = _run_cmd(args, timeout=20)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ffmpeg execution failed: {e}")
    if res.returncode != 0:
        raise HTTPException(status_code=500, detail=f"ffmpeg error: {res.stderr.decode(errors='ignore')}")
    return out_path


@app.get("/videos", response_model=List[StreamInfo])
async def list_videos():
    """Return the catalog of available YouTube links."""
    return VIDEOS


## Health endpoint removed after setup stabilization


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
        raise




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
        if source in ("stream", "video"):
            entry = next((s for s in VIDEOS if s["id"] == source_id), None)
            if not entry:
                await websocket.send_json({"error": f"{source} not found"})
                await websocket.close()
                return
            path_or_url = entry["source"]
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
                data = await resolve_and_capture(path_or_url, source)
            except Exception as e:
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
