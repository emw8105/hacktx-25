import shlex
import subprocess
import asyncio
import time
import os
from datetime import datetime

# requests and aiofiles are optional runtime deps; import them only where used


def _run_cmd(cmd: str | list, timeout: int = 10) -> subprocess.CompletedProcess:
    """Run a command and return CompletedProcess. Accepts a string or a list of args.

    On Windows, we split with posix=False to avoid treating backslashes as escapes.
    """
    if isinstance(cmd, str):
        parts = shlex.split(cmd, posix=(os.name != "nt"))
    else:
        parts = cmd
    return subprocess.run(parts, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout)


def write_bytes_sync(path: str, content: bytes):
    """Synchronous helper to write bytes to a file."""
    with open(path, "wb") as f:
        f.write(content)


async def async_save_file(path: str, content: bytes):
    """Asynchronously save bytes to a file.

    Tries to use aiofiles if available; otherwise delegates to a thread executor which
    calls the synchronous writer. This function is safe to schedule with create_task.
    """
    try:
        import aiofiles
        async with aiofiles.open(path, "wb") as af:
            await af.write(content)
        return
    except Exception:
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, write_bytes_sync, path, content)


async def fetch_url_bytes(url: str):
    """Fetch URL content (bytes) in a thread executor and return bytes or None."""
    try:
        import requests
    except Exception:
        return None

    loop = asyncio.get_running_loop()

    def _fetch():
        try:
            r = requests.get(url, timeout=10)
            if r.status_code == 200:
                return r.content
        except Exception:
            return None

    return await loop.run_in_executor(None, _fetch)


async def save_bytes_snapshot(stream_id: str, content: bytes, snapshots_dir: str = "snapshots"):
    """Save given bytes as a timestamped snapshot file under snapshots_dir and return the path.

    This is asynchronous and will use async_save_file internally. Returns the path on success,
    or None on failure.
    """
    try:
        os.makedirs(snapshots_dir, exist_ok=True)
        ts = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
        filename = f"{stream_id}_{ts}.jpg"
        path = os.path.join(snapshots_dir, filename)
        await async_save_file(path, content)
        return path
    except Exception:
        return None


async def save_url_snapshot(stream_id: str, url: str, snapshots_dir: str = "snapshots"):
    """Fetch a URL and save it as a timestamped snapshot; returns the path or None."""
    content = await fetch_url_bytes(url)
    if not content:
        return None
    return await save_bytes_snapshot(stream_id, content, snapshots_dir)


def process_upload(path: str, original_filename: str):
    """Placeholder background task that simulates processing an uploaded video."""
    print(f"Processing upload: {path} ({original_filename})")
    # Simulate extracting frames and calling Gemini for captions
    time.sleep(2)
    captions = ["A star field", "A streak from a satellite", "A bright object"]

    # Simulate sending captions to Lyria RealTime to generate audio
    time.sleep(1)
    audio_path = path + ".mp3"
    with open(audio_path, "wb") as f:
        f.write(b"FAKEAUDIO")

    print(f"Finished processing, audio: {audio_path}")
    return {"audio": audio_path, "captions": captions}





