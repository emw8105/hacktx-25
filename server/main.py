from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
import uvicorn
import asyncio
from utils import (
    save_bytes_snapshot,
    ytdlp_extract_info,
    select_stream_url,
    ffmpeg_capture_frame as capture_frame_from_video,
    ffmpeg_copy_clip,
)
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


def resolve_and_capture_sync(source_input: str, source_type: str, offset_seconds: Optional[int] = None):
    """Synchronous helper that resolves a source (YouTube URL or local path) and returns JPG bytes.

    This function performs blocking work (yt-dlp, ffmpeg, requests) and is intended to run
    in a thread executor via `run_in_executor` from async code.
    Returns raw JPEG bytes on success, or raises an exception on failure.
    """
    # 1) local uploaded video
    if source_type in ("upload", "video") and os.path.exists(source_input):
        print("Checking local video file:", source_input)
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
    print("Checking source with yt-dlp:", source_input)
    info = ytdlp_extract_info(source_input)

    is_live = False
    direct_url = None
    chosen_fmt = None
    http_headers = None
    if info:
        is_live, direct_url, chosen_fmt, http_headers = select_stream_url(info)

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
            clip_path = ffmpeg_copy_clip(direct_url, http_headers, duration=7)
            if clip_path and os.path.exists(clip_path):
                try:
                    jpg_path = capture_frame_from_video(clip_path, seconds=5, input_seek=True)
                    try:
                        with open(jpg_path, "rb") as f:
                            data = f.read()
                    finally:
                        try:
                            os.remove(jpg_path)
                        except Exception:
                            pass
                    return data
                finally:
                    try:
                        os.remove(clip_path)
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


async def resolve_and_capture(source_input: str, source_type: str, offset_seconds: Optional[int] = None):
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, resolve_and_capture_sync, source_input, source_type, offset_seconds)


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
