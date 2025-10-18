from fastapi import FastAPI, UploadFile, File, WebSocket, WebSocketDisconnect, BackgroundTasks
from fastapi.responses import JSONResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import uuid
import os

# Simple in-memory catalog for demo; replace with DB in production
STREAMS = [
    {"id": "iss", "name": "ISS Livestream", "source": "https://example.com/iss"},
    {"id": "ut-telescope", "name": "UT Telescope", "source": "rtsp://ut.example/telescope"}
]

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="HackTX-25 Celestial Audio Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class StreamInfo(BaseModel):
    id: str
    name: str
    source: str


# @app.get("/streams", response_model=List[StreamInfo])
# async def list_streams():
#     return STREAMS


# @app.get("/videos")
# async def list_videos():
#     files = [f for f in os.listdir(UPLOAD_DIR) if os.path.isfile(os.path.join(UPLOAD_DIR, f))]
#     return JSONResponse(content={"videos": files})


# @app.post("/upload")
# async def upload_video(file: UploadFile = File(...)):
   # dummy return for now

# # WebSocket endpoint that will stream audio chunks (simulated) and accept steering prompts
# @app.websocket("/ws/audio/{session_id}")
# async def websocket_audio_endpoint(websocket: WebSocket, session_id: str):
#     await websocket.accept()
#     try:
#         await websocket.send_json({"message": "connected", "session_id": session_id})
#         while True:
#             data = await websocket.receive_json()
#             # Expecting {'type': 'prompt', 'text': '...'} or {'type': 'control', ...}
#             if data.get("type") == "prompt":
#                 # In a real setup, forward prompt to Lyria RealTime and stream audio back
#                 await websocket.send_json({"message": "prompt_received", "text": data.get("text")})
#             else:
#                 await websocket.send_json({"message": "unknown", "data": data})
#     except WebSocketDisconnect:
#         print(f"ws disconnected {session_id}")


# @app.get("/download/{filename}")
# async def download_video(filename: str):
#     path = os.path.join(UPLOAD_DIR, filename)
#     if not os.path.exists(path):
#         return JSONResponse(status_code=404, content={"error": "not found"})
#     return FileResponse(path, filename=filename)
