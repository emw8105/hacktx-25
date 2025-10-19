"""Stubs and helpers for interacting with Gemini LLM.

This file contains the small async wrapper used by the application. Another
developer can replace the stub implementation with real API calls to Gemini.
"""
import asyncio


async def gemini_analyze_image(image_bytes: bytes, user_prompt: str) -> str:
    """Analyze an image and user prompt and return a text prompt suitable for Lyria.

    Replace this stub with real Gemini SDK/HTTP calls. Keep the function async so
    it can perform network requests without blocking the event loop.
    """
    # Simulate a small processing delay
    await asyncio.sleep(0.3)
    hint = "ambient cinematic textures, gentle pads, evolving arpeggios"
    if user_prompt:
        return f"{user_prompt} — {hint}"
    return hint

# --- Lyria RealTime stubs (to be implemented with Gemini Lyria) ---

class LyriaStream:
    """Placeholder for a Lyria streaming session.

    In a real implementation, this would hold the WebSocket/stream handle and any
    state required to push control messages (prompt adjustments) and read audio frames.
    """
    def __init__(self, session_id: str):
        self.session_id = session_id
        self.running = True

    async def close(self):
        self.running = False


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

    async def _generator():
        # Simulate a short startup delay
        await asyncio.sleep(0.2)
        # Dummy stream: emit a few fake chunks then stop
        for _ in range(20):
            if not stream.running:
                break
            # In a real implementation, yield actual audio bytes
            yield b"FAKE_MP3_CHUNK"
            await asyncio.sleep(0.25)

    return stream, _generator()


async def lyria_apply_prompt(stream: LyriaStream, prompt_text: str):
    """Apply a prompt adjustment to an existing Lyria stream (stub).

    In reality, this would send a control message over the Lyria realtime connection
    to steer/adjust the current generation (e.g., softer, more instrumental).
    """
    # Simulate an async control call
    await asyncio.sleep(0.05)
    return {"ok": True, "applied": prompt_text}
