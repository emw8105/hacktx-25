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
