"""Lyria 2 Music Generation Client using Vertex AI REST API.

This module provides a client for generating music with Lyria 2 using Google's Vertex AI REST API.
Unlike typical WebSocket streaming, Lyria 2 generates complete 30-second audio clips via HTTP POST.
"""

from __future__ import annotations

import asyncio
import base64
import os
from typing import Optional, Dict, Any

import dotenv

dotenv.load_dotenv()

# Environment configuration
PROJECT_ID = os.getenv("GOOGLE_CLOUD_PROJECT") or os.getenv("GCP_PROJECT_ID")
LOCATION = os.getenv("LYRIA_LOCATION", "us-central1")


class LyriaClient:
    """Client for Lyria 2 music generation via Vertex AI REST API."""

    def __init__(self, project_id: Optional[str] = None, location: str = "us-central1"):
        self.project_id = project_id or PROJECT_ID
        if not self.project_id:
            raise RuntimeError("Google Cloud PROJECT_ID not set (set GOOGLE_CLOUD_PROJECT or GCP_PROJECT_ID)")
        
        self.location = location
        self.model_endpoint = (
            f"https://{location}-aiplatform.googleapis.com/v1/"
            f"projects/{self.project_id}/locations/{location}/"
            f"publishers/google/models/lyria-002:predict"
        )
        self._access_token: Optional[str] = None

    async def _get_access_token(self) -> str:
        """Get Google Cloud access token using Application Default Credentials."""
        if self._access_token:
            return self._access_token
            
        try:
            import google.auth
            import google.auth.transport.requests
        except ImportError as e:
            raise RuntimeError(
                "google-auth is required for Lyria API access. "
                "Install with: pip install google-auth"
            ) from e

        def _get_token():
            creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
            auth_req = google.auth.transport.requests.Request()
            creds.refresh(auth_req)
            return creds.token

        token = await asyncio.to_thread(_get_token)
        self._access_token = token
        return token

    async def generate_music(
        self,
        prompt: str,
        *,
        negative_prompt: Optional[str] = None,
        sample_count: int = 1,
        seed: Optional[int] = None,
    ) -> list[bytes]:
        """Generate music from a text prompt using Lyria 2.

        Args:
            prompt: Detailed description of the music to generate (genre, mood, tempo, instruments)
            negative_prompt: Optional description of what to exclude
            sample_count: Number of audio samples to generate (1-3). Cannot be used with seed.
            seed: Optional seed for deterministic generation. Cannot be used with sample_count > 1.

        Returns:
            List of audio bytes (WAV format, 48kHz, 30 seconds each)

        Raises:
            ValueError: If both sample_count > 1 and seed are specified
            RuntimeError: If API call fails
        """
        if seed is not None and sample_count > 1:
            raise ValueError("seed and sample_count > 1 cannot be set in the same request")

        # Build request payload
        request_body: Dict[str, Any] = {"prompt": prompt}
        if negative_prompt:
            request_body["negative_prompt"] = negative_prompt
        if seed is not None:
            request_body["seed"] = seed
        else:
            request_body["sample_count"] = sample_count

        payload = {
            "instances": [request_body],
            "parameters": {}
        }

        # Get access token
        token = await self._get_access_token()

        # Make HTTP request
        try:
            import requests
        except ImportError as e:
            raise RuntimeError("requests library is required") from e

        def _make_request():
            headers = {
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            }
            response = requests.post(self.model_endpoint, headers=headers, json=payload, timeout=120)
            response.raise_for_status()
            return response.json()

        response_data = await asyncio.to_thread(_make_request)

        # Extract audio bytes from predictions
        predictions = response_data.get("predictions", [])
        audio_clips = []
        for pred in predictions:
            if isinstance(pred, dict) and "bytesBase64Encoded" in pred:
                audio_bytes = base64.b64decode(pred["bytesBase64Encoded"])
                audio_clips.append(audio_bytes)

        return audio_clips


# Singleton instance for module-level usage
_default_client: Optional[LyriaClient] = None


def get_client(project_id: Optional[str] = None, location: str = "us-central1") -> LyriaClient:
    """Get or create the default Lyria client."""
    global _default_client
    if _default_client is None or _default_client.project_id != (project_id or PROJECT_ID):
        _default_client = LyriaClient(project_id=project_id, location=location)
    return _default_client


async def generate_music(
    prompt: str,
    *,
    negative_prompt: Optional[str] = None,
    sample_count: int = 1,
    seed: Optional[int] = None,
    project_id: Optional[str] = None,
) -> list[bytes]:
    """Generate music using the default Lyria client.
    
    Convenience function that wraps LyriaClient.generate_music().
    
    Args:
        prompt: Detailed description of the music (genre, mood, tempo, instruments)
        negative_prompt: Optional description of what to exclude
        sample_count: Number of samples (1-3)
        seed: Optional seed for deterministic generation
        project_id: Optional Google Cloud project ID
    
    Returns:
        List of audio bytes (WAV format, 48kHz, 30 seconds)
    """
    client = get_client(project_id=project_id)
    return await client.generate_music(
        prompt,
        negative_prompt=negative_prompt,
        sample_count=sample_count,
        seed=seed,
    )
