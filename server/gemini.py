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

# lyria api call as well
