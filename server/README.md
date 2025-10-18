Snapshot endpoints and optional tools
-----------------------------------

The server provides two snapshot endpoints used by the client landing page to show a preview image:
- `GET /snapshot/stream/{stream_id}`
	- Captures a single frame from the current livestream (YouTube) and returns a JPEG.
	- Requires `yt-dlp` (to resolve the direct stream URL) and `ffmpeg` (to extract a frame). If these tools
- `GET /snapshot/video/{filename}`
	- Captures a single frame from an uploaded video at ~3 seconds offset and returns a JPEG.
	- Requires `ffmpeg` for frame extraction.
MVP vs worker mode
-------------------

For rapid hackathon development, the server defaults to using FastAPI BackgroundTasks to process uploads
in the background (no Redis required). This is sufficient for light workloads and demos. For heavier
processing (frame extraction for long videos, high concurrency, or production), run Redis + RQ and
configure the upload endpoint to enqueue work to RQ instead of BackgroundTasks.
Installing optional tools (Windows examples)
------------------------------------------

1. ffmpeg: download a Windows static build from https://ffmpeg.org and add it to PATH.
2. yt-dlp: install with pip in your venv: `pip install yt-dlp` or download the exe and add to PATH.

If you do not want to install these tools you can still use the server for uploads and background processing
— the snapshot endpoints will just return errors until the tools are installed.
HackTX-25 Backend

This folder contains a FastAPI-based backend skeleton for the HackTX-25 project (celestial livestreams -> Gemini text -> Lyria RealTime audio).

What is included:
- `server/main.py`: FastAPI app with endpoints and a WebSocket stub for audio streaming.
- `server/tasks.py`: background task stubs for processing uploads.
- `requirements.txt`: Python dependencies for development.

Quickstart (Windows PowerShell):

1. Install deps:
```
pip install -r server\requirements.txt
```

2. Run the FastAPI app:
```
uvicorn server.main:app --reload --host 0.0.0.0 --port 8000
```

Notes:
- Gemini and Lyria calls are stubbed. Insert real API calls in `server/tasks.py` and in the WebSocket handler in `server/main.py`.
- This is a minimal skeleton to get started rapidly during the hackathon.
