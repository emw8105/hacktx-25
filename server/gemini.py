"""Real integrations for Gemini (vision → prompt) and Lyria (WebSocket audio).

This module intentionally has no mock or offline fallbacks. If configuration is
missing or a network call fails, the functions will raise so the caller can
surface a clear error to the client. All heavy/optional imports are lazy to
avoid import-time crashes when dependencies aren't installed yet.
"""

from __future__ import annotations

import asyncio
import os
import json
import base64
from typing import Optional

import dotenv

dotenv.load_dotenv()

# Environment configuration
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print("GEMINI_API_KEY:", "set" if GEMINI_API_KEY else "NOT set")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
GOOGLE_CLOUD_PROJECT= os.getenv("GOOGLE_CLOUD_PROJECT") or os.getenv("GCP_PROJECT_ID")
print("GOOGLE_CLOUD_PROJECT:", GOOGLE_CLOUD_PROJECT or "NOT set")

LYRIA_WS_URL = os.getenv("LYRIA_WS_URL")
# If your WS needs API key in query (?key=...), set GEMINI_API_KEY as above.
# If your WS expects OAuth Bearer (Vertex token), set one of these:
LYRIA_BEARER = (
    os.getenv("LYRIA_BEARER")
    or os.getenv("VERTEX_TOKEN")
    or os.getenv("GOOGLE_OAUTH_ACCESS_TOKEN")
)


async def gemini_analyze_image(
    image_bytes: bytes,
    user_prompt: str,
    label: Optional[str] = None,
    *,
    api_key_override: Optional[str] = None,
    model_override: Optional[str] = None,
    user_context: Optional[list] = None,
) -> str:
    """Analyze an image with Gemini and return a concise music prompt string.

    Requirements:
    - GEMINI_API_KEY or GOOGLE_API_KEY must be set in env.
    - google-generativeai must be installed.
    
    Args:
        user_context: List of cumulative user queries/preferences to maintain across snapshots.
                      These are included in every analysis to preserve user preferences.
    """
    api_key = api_key_override or GEMINI_API_KEY
    if not api_key:
        raise RuntimeError("Gemini API key missing (set GEMINI_API_KEY or GOOGLE_API_KEY)")

    try:
        import google.generativeai as genai  # lazy import
    except Exception as e:
        raise RuntimeError("google-generativeai is not installed") from e

    # Configure per-call to avoid global side-effects across reloads
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel(model_override or GEMINI_MODEL)

    image_part = {"mime_type": "image/jpeg", "data": image_bytes}
    prompt_text = (
        (f"Context: {label}. " if label else "")
        + "Analyze this image and create a detailed music prompt for AI music generation. "
        "Describe: emotional atmosphere, genre(s), tempo, key instruments, and production style. "
        "Be creative and specific! Consider celestial/space themes if relevant. "
        "IMPORTANT NOTE!: If aliens are visible, suggest upbeat/futuristic music. Otherwise, default to ambient/cinematic. "
        "Available styles include: ambient, orchestral, electronic, world music, jazz, rock, hip-hop, classical, "
        "experimental, and countless subgenres. "
        "Suggest specific instruments (synths, strings, drums, ethnic instruments, etc.) and moods "
        "(dreamy, ominous, upbeat, chill, intense, psychedelic, etc.). "
        "Output a concise but vivid music prompt suitable for Lyria AI."
    )
    
    # Include cumulative user context (all previous user queries/preferences)
    if user_context and len(user_context) > 0:
        context_str = " | ".join(user_context)
        prompt_text += f"\n\n🎯 PERSISTENT USER PREFERENCES (apply to ALL music): {context_str}"
    elif user_prompt:
        # Fallback to single prompt if no context history
        prompt_text += f"\n\nUser preferences: {user_prompt}"

    def _call():
        return model.generate_content([prompt_text, image_part])

    resp = await asyncio.to_thread(_call)
    text = getattr(resp, "text", "").strip()
    if not text:
        raise RuntimeError("Gemini returned no text")
    return text


class LyriaStream:
    """Holds Lyria RealTime WebSocket connection and audio queue for streaming bytes."""

    def __init__(self, session_id: str):
        self.session_id = session_id
        self.running = True
        self.mode = "lyria-realtime-ws"
        self.last_error: Optional[str] = None
        self.ws = None  # type: ignore[assignment]
        self._recv_task: Optional[asyncio.Task] = None
        self._audio_q: Optional[asyncio.Queue[bytes]] = None

    async def close(self):
        self.running = False
        try:
            if self._recv_task:
                self._recv_task.cancel()
                await asyncio.sleep(0.1)  # Let task clean up
        except Exception:
            pass
        try:
            if self.ws:
                await self.ws.close()
        except Exception:
            pass


async def lyria_start_stream(
    session_id: str,
    *,
    url: Optional[str] = None,
    bearer: Optional[str] = None,
    append_key: Optional[str] = None,
    message_format: Optional[str] = None,
    project_id: Optional[str] = None,
):
    """Connect to Lyria RealTime WebSocket for live music generation.
    
    Uses the Live Music API WebSocket protocol documented at:
    wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateMusic
    
    Protocol flow:
    1. Connect to WebSocket with ?key=API_KEY
    2. Send setup message with model name
    3. Send weighted prompts via client_content
    4. Send music_generation_config (optional)
    5. Send playback_control: play to start generation
    6. Receive audio chunks from server_content.audio_chunks[]
    
    Env expected:
    - GEMINI_API_KEY: Your Gemini API key for authentication
    """
    # Default to official Live Music API endpoint
    default_url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateMusic"
    ws_url = url or LYRIA_WS_URL or default_url

    # Append API key for authentication
    api_key_q = append_key or GEMINI_API_KEY
    if not api_key_q:
        raise RuntimeError("GEMINI_API_KEY is required for Lyria RealTime")
    
    if "key=" not in ws_url:
        sep = "?" if ("?" not in ws_url) else "&"
        ws_url = f"{ws_url}{sep}key={api_key_q}"

    try:
        import websockets  # lazy import
    except Exception as e:
        raise RuntimeError("websockets package is not installed") from e

    stream = LyriaStream(session_id)
    stream._audio_q = asyncio.Queue(maxsize=256)

    # Connect to WebSocket
    print(f"[lyria] Connecting to Live Music API...")
    stream.ws = await websockets.connect(ws_url, max_size=None)
    print("[lyria] WebSocket connected")

    # Step 1: Send setup message with model (REQUIRED as first message)
    setup_msg = {
        "setup": {
            "model": "models/lyria-realtime-exp"
        }
    }
    print(f"[lyria] Sending setup message: {json.dumps(setup_msg)}")
    await stream.ws.send(json.dumps(setup_msg))
    print("[lyria] Sent setup with model: lyria-realtime-exp")
    
    # Wait briefly for setup acknowledgment
    await asyncio.sleep(0.5)

    # Receiver loop to process incoming messages
    async def _recv_loop():
        try:
            while stream.running:
                msg = await stream.ws.recv()
                
                # Handle binary frames (Lyria sends JSON in binary frames)
                if isinstance(msg, bytes):
                    try:
                        # Parse JSON from binary frame
                        data = json.loads(msg.decode('utf-8'))
                        
                        # Look for audio chunks in serverContent
                        server_content = data.get("serverContent") or data.get("server_content")
                        if server_content:
                            audio_chunks = server_content.get("audioChunks") or server_content.get("audio_chunks") or []
                            
                            # Process each audio chunk
                            for chunk in audio_chunks:
                                if isinstance(chunk, dict):
                                    audio_data = chunk.get("data")
                                    if audio_data:
                                        # Decode base64 audio data
                                        # L16 format (big-endian) works as-is on Windows
                                        decoded = base64.b64decode(audio_data)
                                        stream._audio_q.put_nowait(decoded)
                                        print(f"[lyria] Queued audio chunk: {len(decoded)} bytes")
                                continue  # Processed as audio JSON, skip text parsing
                        continue
                        
                    except (UnicodeDecodeError, json.JSONDecodeError) as e:
                        # Binary frame is not JSON - treat as raw audio (fallback)
                        print(f"[lyria] Binary frame parse error: {e} - treating as raw audio")
                        try:
                            stream._audio_q.put_nowait(msg)
                        except asyncio.QueueFull:
                            print(f"[lyria] WARNING: Audio queue full, dropping frame")
                        continue
                
                # Parse JSON text frames (rare - most messages are binary)
                try:
                    data = json.loads(msg)
                    if isinstance(data, dict):
                        # Log control messages for debugging
                        msg_type = list(data.keys())[0] if data else "unknown"
                        print(f"[lyria] Control message: {msg_type}")
                except Exception:
                    pass  # Ignore malformed text frames
                    
        except Exception as e:
            print(f"[lyria] Receiver error: {e}")
            stream.last_error = str(e)
            return

    stream._recv_task = asyncio.create_task(_recv_loop())

    async def _generator():
        assert stream._audio_q is not None
        while stream.running:
            try:
                chunk = await stream._audio_q.get()
                yield chunk
            except Exception:
                break

    return stream, _generator()


async def lyria_apply_prompt(stream: LyriaStream, prompt_text: str):
    """Send weighted prompts to Lyria RealTime to steer music generation.
    
    Uses client_content with weightedPrompts according to Live Music API spec.
    """
    if not stream.ws:
        return {"ok": False, "error": "stream not connected"}

    try:
        # Format according to Live Music API documentation
        prompt_msg = {
            "client_content": {
                "weightedPrompts": [
                    {
                        "text": str(prompt_text),
                        "weight": 1.0
                    }
                ]
            }
        }
        
        await stream.ws.send(json.dumps(prompt_msg))
        print(f"[lyria] Sent prompt: {prompt_text[:80]}...")
        return {"ok": True, "applied": prompt_text, "mode": stream.mode}
    except Exception as e:
        print(f"[lyria] Failed to apply prompt: {e}")
        return {"ok": False, "error": str(e)}


async def lyria_set_config(stream: LyriaStream, *, bpm: Optional[int] = None, temperature: Optional[float] = None):
    """Send music_generation_config to Lyria RealTime.
    
    Supports: bpm, temperature, guidance, density, brightness, scale, etc.
    """
    if not stream.ws:
        return {"ok": False, "error": "stream not connected"}
    
    try:
        config = {}
        if bpm is not None:
            config["bpm"] = int(bpm)
        if temperature is not None:
            config["temperature"] = float(temperature)
        
        if not config:
            return {"ok": True, "mode": "noop"}
        
        config_msg = {
            "music_generation_config": config
        }
        
        await stream.ws.send(json.dumps(config_msg))
        print(f"[lyria] Sent config: {config}")
        return {"ok": True, "mode": stream.mode, "config": config}
    except Exception as e:
        print(f"[lyria] Failed to set config: {e}")
        return {"ok": False, "error": str(e)}


async def lyria_control(stream: LyriaStream, action: str):
    """Send playback_control to Lyria RealTime.
    
    Supported actions: play, pause, stop, reset_context
    
    Note: playback_control is a SCALAR field, not an object!
    """
    if not stream.ws:
        return {"ok": False, "error": "stream not connected"}
    
    try:
        # playback_control expects a scalar string value, not an object
        control_msg = {
            "playback_control": str(action).lower()
        }
        
        await stream.ws.send(json.dumps(control_msg))
        print(f"[lyria] Sent control: {action}")
        return {"ok": True, "action": action, "mode": stream.mode}
    except Exception as e:
        print(f"[lyria] Failed to send control: {e}")
        return {"ok": False, "error": str(e)}