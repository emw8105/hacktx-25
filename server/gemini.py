"""Helpers for interacting with Gemini and Lyria.

This module provides a real Gemini integration (via google-generativeai) with a
safe fallback when the API key is missing or errors occur, plus Lyria stubs to
simulate realtime audio and prompt adjustments.
"""
import asyncio
import os
import json
import base64
from typing import Optional

import google.generativeai as genai
from google.generativeai import types as gemini_types
# Lazy-import google.genai and websockets where needed to avoid hard import failures
try:
    import dotenv
    dotenv.load_dotenv()
except Exception:
    pass

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

_gemini_ready = False
_gemini_model: Optional[genai.GenerativeModel] = None
if GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        _gemini_model = genai.GenerativeModel("gemini-2.0-flash")
        _gemini_ready = True
    except Exception as _e:
        _gemini_ready = False

async def gemini_analyze_image(image_bytes: bytes, user_prompt: str) -> str:
    """Analyze an image and return a prompt suitable for Lyria.

    Uses Gemini when configured; otherwise falls back to a deterministic hint so
    the rest of the system behaves predictably during development.
    """
    if _gemini_ready and _gemini_model is not None:
        try:
            return await analyze_image_with_gemini(image_bytes, user_prompt)
        except Exception as _err:
            # Fall through to stub if Gemini errors
            pass

    # Fallback stub
    await asyncio.sleep(0.1)
    hint = "ambient cinematic textures, gentle pads, evolving arpeggios"
    return f"{user_prompt} — {hint}" if user_prompt else hint

# lyria api call as well

async def analyze_image_with_gemini(image_bytes: bytes, user_prompt: str) -> str:
    """Call Gemini to analyze the image and produce a music prompt.

    This function offloads the blocking SDK call to a worker thread to keep the
    event loop responsive.
    """
    if not _gemini_ready or _gemini_model is None:
        raise RuntimeError("Gemini not configured")

    image_part = gemini_types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")

    prompt_text = (
        "Please analyze this image and suggest a musical mood and style. Consider: "
        "1. The emotional atmosphere (peaceful, dramatic, mysterious, etc.). "
        "2. Potential musical genres that would match the scene. "
        "3. Specific musical elements (tempo, instruments, dynamics). "
        "4. Any celestial or astronomical elements that could influence the sound. "
        "Feel free to use these Instruments: 303 Acid Bass, 808 Hip Hop Beat, Accordion, Alto Saxophone, Bagpipes, Balalaika Ensemble, Banjo, Bass Clarinet, Bongos, Boomy Bass, Bouzouki, Buchla Synths, Cello, Charango, Clavichord, Conga Drums, Didgeridoo, Dirty Synths, Djembe, Drumline, Dulcimer, Fiddle, Flamenco Guitar, Funk Drums, Glockenspiel, Guitar, Hang Drum, Harmonica, Harp, Harpsichord, Hurdy-gurdy, Kalimba, Koto, Lyre, Mandolin, Maracas, Marimba, Mbira, Mellotron, Metallic Twang, Moog Oscillations, Ocarina, Persian Tar, Pipa, Precision Bass, Ragtime Piano, Rhodes Piano, Shamisen, Shredding Guitar, Sitar, Slide Guitar, Smooth Pianos, Spacey Synths, Steel Drum, Synth Pads, Tabla, TR-909 Drum Machine, Trumpet, Tuba, Vibraphone, Viola Ensemble, Warm Acoustic Guitar, Woodwinds. "
        "These Music Genres: Acid Jazz, Afrobeat, Alternative Country, Baroque, Bengal Baul, Bhangra, Bluegrass, Blues Rock, Bossa Nova, Breakbeat, Celtic Folk, Chillout, Chiptune, Classic Rock, Contemporary R&B, Cumbia, Deep House, Disco Funk, Drum & Bass, Dubstep, EDM, Electro Swing, Funk Metal, G-funk, Garage Rock, Glitch Hop, Grime, Hyperpop, Indian Classical, Indie Electronic, Indie Folk, Indie Pop, Irish Folk, Jam Band, Jamaican Dub, Jazz Fusion, Latin Jazz, Lo-Fi Hip Hop, Marching Band, Merengue, New Jack Swing, Minimal Techno, Moombahton, Neo-Soul, Orchestral Score, Piano Ballad, Polka, Post-Punk, 60s Psychedelic Rock, Psytrance, R&B, Reggae, Reggaeton, Renaissance Music, Salsa, Shoegaze, Ska, Surf Rock, Synthpop, Techno, Trance, Trap Beat, Trip Hop, Vaporwave, Witch house. "
        "And these Moods: Acoustic Instruments, Ambient, Bright Tones, Chill, Crunchy Distortion, Danceable, Dreamy, Echo, Emotional, Ethereal Ambience, Experimental, Fat Beats, Funky, Glitchy Effects, Huge Drop, Live Performance, Lo-fi, Ominous Drone, Psychedelic, Rich Orchestration, Saturated Tones, Subdued Melody, Sustained Chords, Swirling Phasers, Tight Groove, Unsettling, Upbeat, Virtuoso, Weird Noises. "
    )
    if user_prompt:
        prompt_text += f" Also consider these user requests: {user_prompt}"

    def _call():
        return _gemini_model.generate_content([prompt_text, image_part])

    # Offload to thread to avoid blocking event loop
    response = await asyncio.to_thread(_call)
    return getattr(response, "text", "") or ""
    

class LyriaStream:
    """Placeholder for a Lyria streaming session.

    In a real implementation, this would hold the WebSocket/stream handle and any
    state required to push control messages (prompt adjustments) and read audio frames.
    """
    def __init__(self, session_id: str):
        self.session_id = session_id
        self.running = True
        # Real connection fields (used when LYRIA_WS_URL is configured)
        self.ws = None  # type: ignore[assignment]
        self._recv_task = None
        self._audio_q = None
        # genai live session
        self._genai_client = None
        self._genai_session = None  # session context object

    async def close(self):
        self.running = False
        try:
            if self._recv_task:
                self._recv_task.cancel()
        except Exception:
            pass
        try:
            if self.ws:
                await self.ws.close()
        except Exception:
            pass
        # Close genai live session if any
        try:
            if self._genai_session:
                # Graceful exit of async context
                await self._genai_session.__aexit__(None, None, None)
        except Exception:
            pass


async def lyria_connect_and_stream(session_id: str):
    """Legacy helper kept for compatibility: async generator yielding audio chunks.

    Prefer using `lyria_start_stream` which returns the stream handle and generator.
    """
    stream, gen = await lyria_start_stream(session_id)
    try:
        async for chunk in gen:
            yield chunk
    finally:
        await stream.close()


async def lyria_start_stream(session_id: str):
    """Start a Lyria session and return (stream_handle, audio_chunk_generator).

    The generator yields bytes-like audio chunks until `stream_handle.close()` is called.
    """
    stream = LyriaStream(session_id)

    # Prefer official google genai live music session when GEMINI_API_KEY is set.
    # Fallback to custom WS if LYRIA_WS_URL provided. Otherwise mock.
    ws_url = os.getenv("LYRIA_WS_URL")
    api_key = os.getenv("LYRIA_API_KEY") or os.getenv("GEMINI_API_KEY")
    lyria_model = os.getenv("LYRIA_MODEL", "models/lyria-realtime-exp")

    if GEMINI_API_KEY:
        try:
            # Try to import the official Live Music SDK
            from google import genai as genai_realtime  # type: ignore
            stream._audio_q = asyncio.Queue(maxsize=200)
            stream._genai_client = genai_realtime.Client(api_key=GEMINI_API_KEY, http_options={'api_version': 'v1alpha'})
            # Manually enter the async context to keep session alive beyond function scope
            stream._genai_session = await stream._genai_client.aio.live.music.connect(model=lyria_model).__aenter__()

            async def _recv_loop_genai():
                try:
                    # Start playback once receiver is ready
                    await stream._genai_session.play()
                    while stream.running:
                        async for message in stream._genai_session.receive():
                            try:
                                chunks = getattr(getattr(message, 'server_content', None), 'audio_chunks', []) or []
                                for ch in chunks:
                                    data = getattr(ch, 'data', b'')
                                    if isinstance(data, (bytes, bytearray)):
                                        try:
                                            stream._audio_q.put_nowait(bytes(data))
                                        except asyncio.QueueFull:
                                            pass
                            except Exception:
                                # ignore malformed messages
                                pass
                            if not stream.running:
                                break
                except Exception:
                    return

            stream._recv_task = asyncio.create_task(_recv_loop_genai())

            async def _generator_genai():
                while stream.running:
                    try:
                        chunk = await stream._audio_q.get()
                        yield chunk
                    except Exception:
                        break

            return stream, _generator_genai()
        except Exception:
            # Fall through to WS or mock if genai live setup fails
            pass

    if ws_url:
        # Real connection path
        stream._audio_q = asyncio.Queue(maxsize=100)

        headers = {}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"

        try:
            import websockets  # lazy import
            stream.ws = await websockets.connect(ws_url, extra_headers=headers or None, max_size=None)

            async def _recv_loop():
                try:
                    while stream.running:
                        msg = await stream.ws.recv()
                        if isinstance(msg, bytes):
                            try:
                                stream._audio_q.put_nowait(msg)
                            except asyncio.QueueFull:
                                # Drop if consumer is too slow
                                pass
                        else:
                            try:
                                data = json.loads(msg)
                                # Accept either base64 or raw hex encoded payloads
                                if isinstance(data, dict) and "audio" in data:
                                    b64 = data.get("audio")
                                    if isinstance(b64, str):
                                        try:
                                            chunk = base64.b64decode(b64)
                                            stream._audio_q.put_nowait(chunk)
                                        except Exception:
                                            pass
                            except Exception:
                                # Ignore non-JSON text frames
                                pass
                except Exception:
                    # Socket closed or error
                    return

            stream._recv_task = asyncio.create_task(_recv_loop())

            async def _generator_real():
                # Yield audio chunks until closed
                while stream.running:
                    try:
                        chunk = await stream._audio_q.get()
                        yield chunk
                    except Exception:
                        break

            return stream, _generator_real()
        except Exception:
            # Fall back to mock if real connection fails
            pass

    # Mock path
    async def _generator_mock():
        await asyncio.sleep(0.2)
        for _ in range(20):
            if not stream.running:
                break
            yield b"FAKE_MP3_CHUNK"
            await asyncio.sleep(0.25)

    return stream, _generator_mock()


async def lyria_apply_prompt(stream: LyriaStream, prompt_text: str):
    """Apply a prompt adjustment to an existing Lyria stream (stub).

    In reality, this would send a control message over the Lyria realtime connection
    to steer/adjust the current generation (e.g., softer, more instrumental).
    """
    # If genai live session available, update weighted prompts
    if stream._genai_session is not None:
        try:
            # Import types lazily
            from google.genai import types as genai_live_types  # type: ignore
            await stream._genai_session.set_weighted_prompts(
                prompts=[genai_live_types.WeightedPrompt(text=str(prompt_text), weight=1.0)]
            )
            return {"ok": True, "applied": prompt_text, "mode": "genai"}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    # If real WS connection available, send a control message; otherwise simulate
    if stream.ws:
        try:
            payload = json.dumps({"type": "prompt", "text": prompt_text, "session": stream.session_id})
            await stream.ws.send(payload)
            return {"ok": True, "applied": prompt_text, "mode": "real"}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    # Mock: pretend we applied the prompt
    await asyncio.sleep(0.01)
    return {"ok": True, "applied": prompt_text, "mode": "mock"}


async def lyria_set_config(stream: LyriaStream, *, bpm: int | None = None, temperature: float | None = None):
    """Set realtime generation configuration when using the official Live SDK.

    Falls back to a no-op in WS/mock modes.
    """
    if stream._genai_session is not None:
        try:
            from google.genai import types as genai_live_types  # type: ignore
            cfg = genai_live_types.LiveMusicGenerationConfig()
            # Only set provided fields; leave others as defaults
            if bpm is not None:
                cfg.bpm = int(bpm)
            if temperature is not None:
                cfg.temperature = float(temperature)
            await stream._genai_session.set_music_generation_config(config=cfg)
            return {"ok": True, "mode": "genai"}
        except Exception as e:
            return {"ok": False, "error": str(e)}
    # No-op for WS/mock
    await asyncio.sleep(0)
    return {"ok": True, "mode": "noop"}


async def lyria_control(stream: LyriaStream, action: str):
    """Control playback when using the official Live SDK.

    Supported actions: play, pause, stop, reset_context. No-op for WS/mock modes.
    """
    if stream._genai_session is not None:
        try:
            action = (action or "").strip().lower()
            if action == "play":
                await stream._genai_session.play()
            elif action == "pause":
                await stream._genai_session.pause()
            elif action == "stop":
                await stream._genai_session.stop()
            elif action == "reset_context":
                await stream._genai_session.reset_context()
            else:
                return {"ok": False, "error": f"unknown action '{action}'"}
            return {"ok": True, "action": action, "mode": "genai"}
        except Exception as e:
            return {"ok": False, "error": str(e)}
    # No-op for WS/mock
    await asyncio.sleep(0)
    return {"ok": True, "action": action, "mode": "noop"}