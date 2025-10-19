HackTX-25 Backend (FastAPI)
---------------------------

This folder contains a FastAPI-based backend for the HackTX-25 project (celestial livestreams → Gemini text → Lyria RealTime audio).

What's here:
- `main.py` – FastAPI app with endpoints and a WebSocket session driver.
- `utils.py` – Async file I/O, snapshot saving, small helpers.
- `gemini.py` – Gemini-analysis stub (replace with real API calls).
- `requirements.txt` – Python dependencies.
- `test.py` – Tiny smoke script that exercises a couple endpoints.

Windows setup (PowerShell)
--------------------------

1) Create and activate a virtual environment (optional but recommended)

```
cd server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2) Install Python dependencies

```
pip install -r requirements.txt
```

3) Run the API server

From the `server` folder you can use either approach:

```
# Option A: python entrypoint
python .\main.py

# Option B: uvicorn directly
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

4) Quick check

Open in your browser: http://127.0.0.1:8000/videos – you should see a list of demo entries.

Snapshot endpoints
------------------

- `GET /snapshot/stream/{stream_id}`
	- Captures a real frame from a YouTube livestream and returns a JPEG.
	- Requires both `yt-dlp` and `ffmpeg`.

WebSocket session
-----------------

- `GET /ws/session/{session_id}`
	- Client sends: `{ type: "start", source: "stream"|"video"|"upload", id: "...", prompt: "..." }`
	- Server captures snapshots periodically, saves them, runs `gemini.py` stub to produce a music prompt, and sends status updates.

Notes
-----

- ffmpeg is resolved solely via `imageio-ffmpeg` to keep setup simple across Windows/macOS/Linux.
- Gemini and Lyria calls are stubs; wire in real APIs in `gemini.py` and the WebSocket handler in `main.py`.
