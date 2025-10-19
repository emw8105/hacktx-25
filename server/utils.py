import shlex
import subprocess
import asyncio
import os
import tempfile
import requests
from typing import Optional, Tuple, Dict, Any
import imageio_ffmpeg
import aiofiles
import yt_dlp as ytdlp
from datetime import datetime
from fastapi import HTTPException

def resolve_ffmpeg_path() -> str:
    """Return the ffmpeg executable from imageio-ffmpeg (pip-provided)."""
    exepath = imageio_ffmpeg.get_ffmpeg_exe()
    if not exepath or not os.path.exists(exepath):
        raise HTTPException(status_code=500, detail="ffmpeg not available from imageio-ffmpeg; run 'pip install imageio-ffmpeg'.")
    return exepath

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
        async with aiofiles.open(path, "wb") as af:
            await af.write(content)
        return
    except Exception:
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, write_bytes_sync, path, content)


async def fetch_url_bytes(url: str):
    """Fetch URL content (bytes) in a thread executor and return bytes or None."""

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
        # strip extension from stream_id if present (e.g., uploaded.mp4 -> uploaded)
        base, _ = os.path.splitext(stream_id)
        base = base or stream_id
        filename = f"{base}_{ts}.jpg"
        path = os.path.join(snapshots_dir, filename)
        await async_save_file(path, content)
        return path
    except Exception:
        return None


# --- Video/YT helpers extracted from main ---

def ytdlp_extract_info(source_input: str) -> Optional[Dict[str, Any]]:
    """Extract metadata using yt-dlp, returning the info dict or None on failure."""
    try:
        with ytdlp.YoutubeDL({"quiet": True, "no_warnings": True, "format": "best"}) as ydl:
            return ydl.extract_info(source_input, download=False)
    except Exception:
        return None


def select_stream_url(info: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]], Optional[Dict[str, str]]]:
    """From a yt-dlp info dict, choose a reasonable format URL and headers.

    Returns (is_live, direct_url, chosen_format, http_headers).
    Picks progressive for VOD when possible; HLS mid-range for live.
    """
    if not info:
        return (False, None, None, None)

    is_live = bool(info.get("is_live", False))
    http_headers = info.get("http_headers") or None
    fmts = info.get("formats", []) or []
    chosen_fmt = None
    direct_url = None

    if not is_live:
        progressive = [
            f for f in fmts
            if f.get("url")
            and f.get("vcodec") and f.get("vcodec") != "none"
            and f.get("acodec") and f.get("acodec") != "none"
            and (f.get("protocol") in ("https", "http") or str(f.get("url")).startswith(("https://", "http://")))
            and (f.get("ext") in ("mp4", "webm"))
        ]
        progressive.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0), reverse=True)
        if progressive:
            chosen_fmt = progressive[0]
            direct_url = chosen_fmt.get("url")
        else:
            for fmt in reversed(fmts):
                if fmt.get("url") and fmt.get("vcodec") and fmt.get("vcodec") != "none":
                    chosen_fmt = fmt
                    direct_url = fmt.get("url")
                    break
    else:
        hls = [
            f for f in fmts
            if f.get("url") and ("m3u8" in (f.get("protocol") or "") or str(f.get("url")).lower().endswith(".m3u8"))
        ]
        hls.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0))
        if hls:
            mid = len(hls) // 2
            chosen_fmt = hls[mid]
            direct_url = chosen_fmt.get("url")
        else:
            for fmt in reversed(fmts):
                if fmt.get("url"):
                    chosen_fmt = fmt
                    direct_url = fmt.get("url")
                    break

    if chosen_fmt and not http_headers:
        http_headers = chosen_fmt.get("http_headers")

    return (is_live, direct_url, chosen_fmt, http_headers)


def ffmpeg_capture_frame(path: str, seconds: Optional[int] = 3, input_seek: bool = True, headers: Optional[Dict[str, str]] = None) -> str:
    """Capture a single JPG frame from a video file/URL at given second offset using ffmpeg.
    Returns the path to the generated JPEG file. Raises HTTPException if ffmpeg fails or not present.
    """
    ffmpeg = resolve_ffmpeg_path()

    out_fd, out_path = tempfile.mkstemp(suffix=".jpg")
    os.close(out_fd)
    args = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin"]
    if headers:
        try:
            header_lines = [f"{k}: {v}" for k, v in headers.items()]
            header_blob = "\r\n".join(header_lines)
            args += ["-headers", header_blob]
        except Exception:
            pass

    if seconds is None or (isinstance(seconds, (int, float)) and seconds <= 0):
        args += ["-i", path, "-frames:v", "1", "-q:v", "2", out_path, "-y"]
    else:
        if input_seek:
            args += ["-ss", str(seconds), "-i", path, "-frames:v", "1", "-q:v", "2", out_path, "-y"]
        else:
            args += ["-i", path, "-ss", str(seconds), "-frames:v", "1", "-q:v", "2", out_path, "-y"]
    try:
        res = _run_cmd(args, timeout=20)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ffmpeg execution failed: {e}")
    if res.returncode != 0:
        raise HTTPException(status_code=500, detail=f"ffmpeg error: {res.stderr.decode(errors='ignore')}")
    return out_path


def ffmpeg_copy_clip(direct_url: str, http_headers: Optional[Dict[str, str]], duration: int = 7) -> Optional[str]:
    """Copy a short clip from a remote stream/URL to a local temp .ts file using ffmpeg.
    Returns the clip path on success, or None.
    """
    try:
        fd, clip_path = tempfile.mkstemp(suffix=".ts")
        os.close(fd)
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
            "-t", str(duration),
            "-c", "copy",
            clip_path,
            "-y",
        ]
        res = _run_cmd(copy_args, timeout=30)
        if res.returncode == 0 and os.path.exists(clip_path):
            return clip_path
        try:
            os.remove(clip_path)
        except Exception:
            pass
        return None
    except Exception:
        return None