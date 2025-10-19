from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File, Form
from fastapi.responses import Response, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
import uvicorn
import asyncio
import wave
from datetime import datetime
from utils import (
    save_bytes_snapshot,
    async_save_file,
    ytdlp_extract_info,
    select_stream_url,
    ffmpeg_capture_frame as capture_frame_from_video,
    ffmpeg_copy_clip,
)
from gemini import (
    gemini_analyze_image,
    lyria_start_stream,
    lyria_apply_prompt,
    LyriaStream,
    lyria_set_config,
    lyria_control,
)
import uuid
import re

# Simple in-memory catalog for demo; replace with DB in production
# contains Youtube livestream links AND youtube videos
VIDEOS = [
    {"id": "iss", "name": "ISS Livestream", "source": "https://www.youtube.com/watch?v=yf5cEJULZXk", "type": "stream"},
    {"id": "juno-probe", "name": "Juno Jupiter Stream", "source": "https://www.youtube.com/watch?v=gpXnp-YtN9Q", "type": "stream"},
    {"id": "mars-asteroid", "name": "Mars Asteroid Collision Stream", "source": "https://www.youtube.com/watch?v=5HfKfMsMp3E", "type": "stream"},
    {"id": "meteor-shower", "name": "October Draconids Meteor Shower Stream", "source": "https://www.youtube.com/watch?v=w9MAeay2ZzU", "type": "stream"},
    {"id": "ut-telescope", "name": "UT Telescope", "source": "https://www.youtube.com/watch?v=EXAMPLE", "type": "video"}, # we'll replace this later
    {"id": "space-journey", "name": "Space Journey", "source": "https://www.youtube.com/watch?v=IWVJq-4zW24", "type": "video"}
]

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

AUDIO_DIR = os.path.join(os.path.dirname(__file__), "audio_sessions")
os.makedirs(AUDIO_DIR, exist_ok=True)

# Track audio buffers per session for download later
session_audio_buffers = {}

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


class AddVideoRequest(BaseModel):
    name: str
    url: str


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


# 
@app.post("/upload/file")
async def upload_file(name: str = Form(...), file: UploadFile = File(...)):
    """Upload a local video file (e.g., mp4). Returns an id to use with snapshot/upload/{id}.

    We store files under UPLOAD_DIR using the saved filename as the id. This keeps
    WebSocket compatibility which expects the upload id to be the filename.
    """
    # derive extension
    orig_name = file.filename or "uploaded.bin"
    _, ext = os.path.splitext(orig_name)
    ext = (ext or "").lower()
    # slug the provided name; we no longer add timestamps to uploaded filenames
    # ensure uniqueness by appending -1, -2, ... if needed
    # notably, the video will NOT be added to the VIDEOS catalog; to share with others, clients can upload to youtube separately
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "upload"
    candidate = f"{slug}{ext}"
    out_path = os.path.join(UPLOAD_DIR, candidate)
    if os.path.exists(out_path):
        i = 1
        while True:
            candidate = f"{slug}-{i}{ext}"
            out_path = os.path.join(UPLOAD_DIR, candidate)
            if not os.path.exists(out_path):
                break
            i += 1
    saved_name = candidate
    content = await file.read()
    await async_save_file(out_path, content)
    return {"id": saved_name, "filename": orig_name, "name": name, "bytes": len(content)}


@app.post("/videos/custom", response_model=StreamInfo)
async def add_custom_video(payload: AddVideoRequest):
    """Register a custom YouTube link in the in-memory catalog. Type is inferred via yt-dlp.

    This allows clients to later call /snapshot/stream/{id} using the returned id.
    """
    # infer type via yt-dlp if possible
    info = ytdlp_extract_info(payload.url)
    is_live = bool(info.get("is_live", False)) if info else False
    vtype = "stream" if is_live else "video"
    # make a simple slug id; ensure uniqueness
    slug = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-") or "item"
    existing_ids = {v["id"] for v in VIDEOS}
    base = slug
    i = 0
    while slug in existing_ids:
        i += 1
        slug = f"{base}-{i}"
        if i > 5:
            slug = f"{base}-{uuid.uuid4().hex[:8]}"
            break
    entry = {"id": slug, "name": payload.name, "source": payload.url, "type": vtype}
    VIDEOS.append(entry)
    return entry


@app.websocket("/ws/session/{session_id}")
async def session_driver(websocket: WebSocket, session_id: str):
    """Session driver that:
      - accepts a client websocket
      - expects first message: {type:'start', source:'stream'|'video'|'upload', id:'<id>', prompt:'<text>'}
      - runs periodic capture + gemini prompt
      - supports interactive client messages while running:
          * {type:'ping'} -> {type:'pong'}
          * {type:'set_prompt', prompt:'...'}
          * {type:'query', text:'...', capture?:bool} -> performs gemini over last/current snapshot
    """
    await websocket.accept()
    recv_task: Optional[asyncio.Task] = None
    audio_forward_task: Optional[asyncio.Task] = None
    lyria_stream: Optional[LyriaStream] = None
    try:
        # 1) Initial start message
        msg = await websocket.receive_json()
        if not isinstance(msg, dict) or msg.get("type") != "start":
            await websocket.send_json({"error": "expected start message"})
            await websocket.close()
            return

        source = msg.get("source")
        source_id = msg.get("id")
        user_prompt = msg.get("prompt", "")
        # Optional runtime overrides for Lyria/Gemini
        lyria_url = msg.get("lyria_url")
        lyria_bearer = msg.get("lyria_bearer")
        lyria_append_key = msg.get("lyria_append_key")
        lyria_message_format = msg.get("lyria_message_format")
        gemini_key = msg.get("gemini_api_key") or msg.get("google_api_key")
        gemini_model = msg.get("gemini_model")

        # Resolve path_or_url for the chosen source
        path_or_url = None
        if source in ("stream", "video"):
            entry = next((s for s in VIDEOS if s["id"] == source_id), None)
            if not entry:
                await websocket.send_json({"error": f"{source} not found"})
                await websocket.close()
                return
            path_or_url = entry["source"]
        elif source == "upload":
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

        # Initialize audio buffer for this session
        session_audio_buffers[session_id] = bytearray()

        # Hold onto the last snapshot for ad-hoc queries
        last_snapshot: Optional[bytes] = None

        # Track offset seconds for VOD/upload progression, starts at 3 seconds
        current_offset: int = 3

        # Start Lyria audio stream immediately and forward chunks to client as binary frames
        try:
            lyria_stream, audio_gen = await lyria_start_stream(
                session_id,
                url=lyria_url,
                bearer=lyria_bearer,
                append_key=lyria_append_key,
                message_format=lyria_message_format,
            )

            async def _forward_audio():
                try:
                    async for chunk in audio_gen:
                        # Send raw audio bytes to client; client can decode/play
                        await websocket.send_bytes(chunk)
                        # Also buffer for download later
                        if session_id in session_audio_buffers:
                            session_audio_buffers[session_id].extend(chunk)
                except WebSocketDisconnect:
                    return
                except Exception as e:
                    try:
                        await websocket.send_json({"error": f"audio_forward_failed: {e}"})
                    except Exception:
                        pass

            audio_forward_task = asyncio.create_task(_forward_audio())
            
            # Send status message, but catch if client disconnected
            try:
                await websocket.send_json({"status": "lyria_stream_started", "mode": getattr(lyria_stream, "mode", "unknown")})
            except (WebSocketDisconnect, RuntimeError):
                # Client disconnected immediately, clean up and return
                if lyria_stream:
                    lyria_stream.running = False
                return
            
            # ⚡ CRITICAL FIX: Capture first frame and analyze BEFORE starting playback
            # This ensures Lyria generates music based on the actual video content
            # instead of a generic default prompt
            try:
                # Capture initial frame
                initial_offset = 0 if source in ("stream", "video") else current_offset
                initial_frame = await resolve_and_capture(path_or_url, source, offset_seconds=initial_offset)
                
                # Build context label
                ctx_label = None
                if source in ("stream", "video"):
                    ctx_label = entry.get("name") if entry else None
                elif source == "upload":
                    ctx_label = os.path.basename(path_or_url)
                
                # Analyze with Gemini to get detailed music prompt
                analyzed_prompt = await gemini_analyze_image(
                    initial_frame, user_prompt, ctx_label,
                    api_key_override=gemini_key, model_override=gemini_model
                )
                
                # Apply the analyzed prompt (much more detailed and context-aware)
                await lyria_apply_prompt(lyria_stream, analyzed_prompt)
                try:
                    await websocket.send_json({"type": "lyria_prompt_applied", "initial": True, "prompt": analyzed_prompt[:100] + "..."})
                except (WebSocketDisconnect, RuntimeError):
                    # Client disconnected, stop processing
                    if lyria_stream:
                        lyria_stream.running = False
                    return
                
                # Save initial snapshot
                last_snapshot = initial_frame
                try:
                    asyncio.create_task(save_bytes_snapshot(session_id, initial_frame))
                except Exception:
                    pass
                
            except Exception as e:
                # Fallback to user prompt or default if analysis fails
                fallback_prompt = user_prompt if user_prompt else "Ambient, atmospheric music. Slow tempo, gentle melodies."
                await lyria_apply_prompt(lyria_stream, fallback_prompt)
                try:
                    await websocket.send_json({"type": "lyria_prompt_applied", "initial": True, "error": str(e), "fallback": True})
                except (WebSocketDisconnect, RuntimeError):
                    # Client disconnected, stop processing
                    if lyria_stream:
                        lyria_stream.running = False
                    return
            
            # Set music generation config
            try:
                await lyria_set_config(lyria_stream, bpm=80, temperature=0.7)
                    
                # NOW call play() with the proper analyzed prompt already applied
                await lyria_control(lyria_stream, "play")
                try:
                    await websocket.send_json({"type": "lyria_playback_started"})
                except (WebSocketDisconnect, RuntimeError):
                    # Client disconnected, stop processing
                    if lyria_stream:
                        lyria_stream.running = False
                    return
            except Exception as e:
                try:
                    await websocket.send_json({"type": "lyria_error", "error": str(e)})
                except (WebSocketDisconnect, RuntimeError):
                    # Client disconnected, stop processing
                    if lyria_stream:
                        lyria_stream.running = False
                    return
        except Exception as e:
            # Client disconnected or other error - try to send error but don't fail if can't
            try:
                await websocket.send_json({"error": f"lyria_start_failed: {e}"})
            except (WebSocketDisconnect, RuntimeError):
                pass
            # Clean up and return
            if lyria_stream:
                lyria_stream.running = False
            return

        # Receiver task for user queries and prompt adjustments
        async def recv_loop():
            nonlocal user_prompt, last_snapshot, lyria_stream, current_offset
            try:
                while True:
                    m = await websocket.receive_json()
                    if not isinstance(m, dict):
                        await websocket.send_json({"error": "invalid_message"})
                        continue
                    mtype = m.get("type")
                    if mtype == "ping":
                        await websocket.send_json({"type": "pong"})
                    elif mtype == "control":
                        # Control Lyria playback: play|pause|stop|reset_context
                        action = str(m.get("action", "")).strip().lower()
                        if lyria_stream and action:
                            res = await lyria_control(lyria_stream, action)
                            await websocket.send_json({"type": "lyria_control", "action": action, **res})
                        else:
                            await websocket.send_json({"type": "lyria_control", "ok": False, "error": "missing action or stream"})
                    elif mtype == "set_config":
                        # Update realtime generation config (bpm, temperature)
                        bpm = m.get("bpm")
                        temperature = m.get("temperature")
                        if lyria_stream:
                            res = await lyria_set_config(lyria_stream, bpm=bpm, temperature=temperature)
                            await websocket.send_json({"type": "lyria_config", **res})
                        else:
                            await websocket.send_json({"type": "lyria_config", "ok": False, "error": "stream not ready"})
                    elif mtype == "set_prompt":
                        user_prompt = str(m.get("prompt", ""))
                        await websocket.send_json({"type": "prompt_set", "prompt": user_prompt})
                        # Apply immediately to Lyria if available
                        try:
                            if lyria_stream and user_prompt:
                                await lyria_apply_prompt(lyria_stream, user_prompt)
                                await websocket.send_json({"type": "lyria_prompt_applied"})
                        except Exception as e:
                            await websocket.send_json({"type": "lyria_error", "error": str(e)})
                    elif mtype == "query":
                        query_text = str(m.get("text", "")).strip()
                        force_capture = bool(m.get("capture", False))
                        img: Optional[bytes] = None
                        if force_capture or (last_snapshot is None):
                            try:
                                # For uploads/videos, nudge offset forward to get a fresh frame
                                offs = None
                                if source in ("upload", "video"):
                                    current_offset += 1
                                    offs = current_offset
                                img = await resolve_and_capture(path_or_url, source, offset_seconds=offs)
                                last_snapshot = img
                            except Exception as e:
                                await websocket.send_json({"type": "query_error", "error": f"capture failed: {e}"})
                                continue
                        else:
                            img = last_snapshot

                        try:
                            # Label with human-friendly name for context
                            ctx_label = None
                            if source in ("stream", "video"):
                                ctx_label = entry.get("name") if 'entry' in locals() and entry else None
                            elif source == "upload":
                                ctx_label = os.path.basename(path_or_url)
                            prompt_out = await gemini_analyze_image(
                                img, query_text, ctx_label,
                                api_key_override=gemini_key, model_override=gemini_model
                            )
                        except Exception as e:
                            await websocket.send_json({"type": "query_error", "error": f"gemini failed: {e}"})
                            continue
                        await websocket.send_json({
                            "type": "query_result",
                            "text": query_text,
                            "prompt": prompt_out,
                        })
                        
                        # periodically update Lyria with the new video feed analysis from Gemini
                        try:
                            if lyria_stream and prompt_out:
                                await lyria_apply_prompt(lyria_stream, prompt_out)
                                await websocket.send_json({"type": "lyria_prompt_applied"})
                        except Exception as e:
                            await websocket.send_json({"type": "lyria_error", "error": str(e)})
                    else:
                        await websocket.send_json({"error": "unknown_message_type", "got": mtype})
            except WebSocketDisconnect:
                return

        recv_task = asyncio.create_task(recv_loop())

        # Periodic capture + processing loop
        interval = 15.0
        while True:
            try:
                offs = None
                if source in ("upload", "video"):
                    # progress by 5s between ticks to advance along VODs
                    current_offset += 5
                    offs = current_offset
                data = await resolve_and_capture(path_or_url, source, offset_seconds=offs)
            except Exception as e:
                # If the client disconnected, attempting to send may fail; guard it
                try:
                    await websocket.send_json({"error": f"capture failed: {e}"})
                except Exception:
                    break
                await asyncio.sleep(interval)
                continue

            # Save snapshot asynchronously
            try:
                asyncio.create_task(save_bytes_snapshot(session_id, data))
            except Exception:
                pass

            # retain for interactive queries
            last_snapshot = data

            # Run Gemini with the periodic prompt
            # Build contextual label for Gemini prompt
            ctx_label = None
            try:
                if source in ("stream", "video"):
                    ctx_label = entry.get("name") if 'entry' in locals() and entry else None
                elif source == "upload":
                    ctx_label = os.path.basename(path_or_url)
            except Exception:
                ctx_label = None
            prompt = await gemini_analyze_image(
                data, user_prompt, ctx_label,
                api_key_override=gemini_key, model_override=gemini_model
            )
            # Apply periodic prompt to Lyria too
            try:
                if lyria_stream and prompt:
                    await lyria_apply_prompt(lyria_stream, prompt)
            except Exception as e:
                try:
                    await websocket.send_json({"type": "lyria_error", "error": str(e)})
                except Exception:
                    break

            # Guard outgoing messages; if socket is closed, break the loop
            try:
                await websocket.send_json({"status": "snapshot_processed", "prompt": prompt})
                await websocket.send_json({"status": "heartbeat"})
            except Exception:
                break
            await asyncio.sleep(interval)

    except WebSocketDisconnect:
        print(f"session ws disconnected {session_id}")
    finally:
        if recv_task is not None:
            try:
                recv_task.cancel()
            except Exception:
                pass
        # Stop lyria forwarder and close stream
        try:
            if audio_forward_task:
                audio_forward_task.cancel()
        except Exception:
            pass
        try:
            if lyria_stream:
                await lyria_stream.close()
        except Exception:
            pass
        
        # Save buffered audio to WAV file
        if session_id in session_audio_buffers:
            audio_buffer = session_audio_buffers[session_id]
            if len(audio_buffer) > 0:
                try:
                    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                    filename = f"music_{timestamp}_{session_id}.wav"
                    filepath = os.path.join(AUDIO_DIR, filename)
                    
                    # Lyria audio is 48kHz stereo PCM (16-bit)
                    with wave.open(filepath, 'wb') as wf:
                        wf.setnchannels(2)  # stereo
                        wf.setsampwidth(2)  # 16-bit = 2 bytes
                        wf.setframerate(48000)  # 48kHz
                        wf.writeframes(bytes(audio_buffer))
                    
                    print(f"Saved audio session to: {filepath}")
                except Exception as e:
                    print(f"Failed to save audio for session {session_id}: {e}")
            
            # Clean up the buffer
            del session_audio_buffers[session_id]
        


@app.get("/audio/current/{session_id}")
async def download_current_session(session_id: str):
    """Download the audio from a currently active session (or completed session).
    
    This creates a WAV file from the buffered audio without closing the connection.
    """
    if session_id not in session_audio_buffers:
        # Check if there's a saved file for this session
        try:
            for filename in os.listdir(AUDIO_DIR):
                if session_id in filename and filename.endswith('.wav'):
                    filepath = os.path.join(AUDIO_DIR, filename)
                    return FileResponse(
                        filepath,
                        media_type="audio/wav",
                        filename=filename,
                        headers={
                            "Content-Disposition": f'attachment; filename="{filename}"'
                        }
                    )
        except Exception:
            pass
        raise HTTPException(status_code=404, detail="Session not found or no audio recorded yet")
    
    audio_buffer = session_audio_buffers[session_id]
    if len(audio_buffer) == 0:
        raise HTTPException(status_code=404, detail="No audio data recorded for this session yet")
    
    # Create WAV file in memory or save temporarily
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"music_{timestamp}_{session_id}.wav"
    filepath = os.path.join(AUDIO_DIR, filename)
    
    try:
        # Save the current buffer state (doesn't clear it)
        with wave.open(filepath, 'wb') as wf:
            wf.setnchannels(2)  # stereo
            wf.setsampwidth(2)  # 16-bit = 2 bytes
            wf.setframerate(48000)  # 48kHz
            wf.writeframes(bytes(audio_buffer))
        
        return FileResponse(
            filepath,
            media_type="audio/wav",
            filename=filename,
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"'
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create audio file: {e}")


@app.get("/audio/list")
async def list_audio_files():
    """List all saved audio files."""
    try:
        files = []
        for filename in os.listdir(AUDIO_DIR):
            if filename.endswith('.wav'):
                filepath = os.path.join(AUDIO_DIR, filename)
                stat = os.stat(filepath)
                files.append({
                    "filename": filename,
                    "size": stat.st_size,
                    "created": datetime.fromtimestamp(stat.st_ctime).isoformat(),
                    "modified": datetime.fromtimestamp(stat.st_mtime).isoformat(),
                })
        # Sort by creation time, newest first
        files.sort(key=lambda x: x["created"], reverse=True)
        return {"files": files}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list audio files: {e}")


@app.get("/audio/download/{filename}")
async def download_audio(filename: str):
    """Download a saved audio file."""
    # Security: only allow .wav files and prevent path traversal
    if not filename.endswith('.wav') or '/' in filename or '\\' in filename or '..' in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    
    filepath = os.path.join(AUDIO_DIR, filename)
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Audio file not found")
    
    return FileResponse(
        filepath,
        media_type="audio/wav",
        filename=filename,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        }
    )


@app.get("/audio/latest")
async def get_latest_audio():
    """Get the most recently created audio file."""
    try:
        files = []
        for filename in os.listdir(AUDIO_DIR):
            if filename.endswith('.wav'):
                filepath = os.path.join(AUDIO_DIR, filename)
                stat = os.stat(filepath)
                files.append({
                    "filename": filename,
                    "filepath": filepath,
                    "created": stat.st_ctime,
                })
        
        if not files:
            raise HTTPException(status_code=404, detail="No audio files found")
        
        # Get the most recent file
        latest = max(files, key=lambda x: x["created"])
        
        return FileResponse(
            latest["filepath"],
            media_type="audio/wav",
            filename=latest["filename"],
            headers={
                "Content-Disposition": f'attachment; filename="{latest["filename"]}"'
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get latest audio: {e}")


############ ONLY USED FOR TESTING PURPOSES #############
# the real data will get passed straight to the currently unwritten logic
@app.get("/snapshot/videos/{video_id}")
async def snapshot_video(video_id: str):
    """Return a single JPEG frame from the current livestream. Requires `yt-dlp` and `ffmpeg`.

    If the tools are not available or an error occurs, an error JSON will be returned.
    """
    video = next((s for s in VIDEOS if s["id"] == video_id), None)
    if not video:
        raise HTTPException(status_code=404, detail="video not found")
    try:
        data = await resolve_and_capture(video["source"], video.get("type", "stream"), offset_seconds=0)
        # save in background and return bytes directly
        try:
            asyncio.create_task(save_bytes_snapshot(video_id, data))
        except Exception:
            pass
        return Response(content=data, media_type="image/jpeg")
    except HTTPException as e:
        raise

@app.get("/snapshot/upload/{upload_id}")
async def snapshot_upload(upload_id: str):
    """Snapshot a frame from an uploaded local video by its upload id (the saved filename).

    The snapshot offset is fixed internally (no user-provided seconds) to keep behavior consistent.
    """
    path = os.path.join(UPLOAD_DIR, upload_id)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="upload not found")
    try:
        data = await resolve_and_capture(path, "upload", offset_seconds=None)
        try:
            asyncio.create_task(save_bytes_snapshot(upload_id, data))
        except Exception:
            pass
        return Response(content=data, media_type="image/jpeg")
    except HTTPException:
        raise


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)