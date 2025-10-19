"""
Continuous music recorder - streams music indefinitely and saves to timestamped WAV files.

This client:
1. Connects to backend and streams music continuously
2. Saves audio in segments (e.g., every 60 seconds) with timestamps
3. Continues indefinitely, creating new files as it goes
4. Music transitions smoothly as Gemini analyzes new frames every 15s

Usage:
    python continuous_recorder.py
    
    # Custom segment length (seconds)
    SEGMENT_LENGTH=30 python continuous_recorder.py
    
    # Custom video
    VIDEO_ID=your_video_id VIDEO_SOURCE=stream python continuous_recorder.py

Requirements:
    pip install websockets
"""

import asyncio
import json
import os
import sys
import wave
import websockets
from datetime import datetime
import uuid


# Configuration from environment
BASE_URL = os.environ.get("BASE_URL", "ws://localhost:8000")
VIDEO_SOURCE = os.environ.get("VIDEO_SOURCE", "stream")  # or "video"
VIDEO_ID = os.environ.get("VIDEO_ID", "jfKfPfyJRdk")  # ISS livestream
INITIAL_PROMPT = os.environ.get("INITIAL_PROMPT", "Ambient, atmospheric music")
SEGMENT_LENGTH = int(os.environ.get("SEGMENT_LENGTH", "60"))  # Save every 60 seconds


class ContinuousRecorder:
    def __init__(self):
        self.session_id = uuid.uuid4().hex[:8]
        self.ws_url = f"{BASE_URL}/ws/session/{self.session_id}"
        self.audio_dir = os.path.join(os.getcwd(), "audio")
        os.makedirs(self.audio_dir, exist_ok=True)
        
        # Stats
        self.total_chunks = 0
        self.total_bytes = 0
        self.files_created = 0
        self.start_time = None
        self.current_segment_buffer = bytearray()
        self.current_segment_start = None
        
    def create_wav_file(self, audio_data: bytes, segment_num: int) -> str:
        """Save audio segment as timestamped WAV file."""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"music_{timestamp}_seg{segment_num:03d}.wav"
        filepath = os.path.join(self.audio_dir, filename)
        
        # Write WAV file: 48kHz, stereo, 16-bit
        with wave.open(filepath, 'wb') as wav:
            wav.setnchannels(2)  # Stereo
            wav.setsampwidth(2)  # 16-bit = 2 bytes
            wav.setframerate(48000)  # 48kHz
            wav.writeframes(audio_data)
        
        duration = len(audio_data) / (48000 * 2 * 2)
        return filepath, duration
    
    async def run(self):
        """Connect and record continuously."""
        print("🎵 Continuous Music Recorder")
        print("=" * 70)
        print(f"Server: {BASE_URL}")
        print(f"Video: {VIDEO_SOURCE}/{VIDEO_ID}")
        print(f"Prompt: {INITIAL_PROMPT}")
        print(f"Segment length: {SEGMENT_LENGTH} seconds")
        print(f"Output directory: {self.audio_dir}")
        print("=" * 70)
        
        try:
            async with websockets.connect(self.ws_url, max_size=None) as ws:
                print("✅ WebSocket connected")
                
                # Start session
                start_message = {
                    "type": "start",
                    "source": VIDEO_SOURCE,
                    "id": VIDEO_ID,
                    "prompt": INITIAL_PROMPT
                }
                await ws.send(json.dumps(start_message))
                print(f"Sent start message\n")
                
                print("Recording... Press Ctrl+C to stop\n")
                
                self.start_time = datetime.now()
                self.current_segment_start = self.start_time
                segment_num = 1
                
                # Receive messages continuously
                async for message in ws:
                    if isinstance(message, bytes):
                        # Binary frame = audio chunk
                        self.total_chunks += 1
                        self.total_bytes += len(message)
                        self.current_segment_buffer.extend(message)
                        
                        # Check if we should save current segment
                        now = datetime.now()
                        segment_elapsed = (now - self.current_segment_start).total_seconds()
                        
                        if segment_elapsed >= SEGMENT_LENGTH:
                            # Save current segment
                            filepath, duration = self.create_wav_file(
                                bytes(self.current_segment_buffer), 
                                segment_num
                            )
                            self.files_created += 1
                            
                            total_elapsed = (now - self.start_time).total_seconds()
                            total_duration = self.total_bytes / (48000 * 2 * 2)
                            
                            print(f"Saved: {os.path.basename(filepath)}")
                            print(f"Duration: {duration:.1f}s | File #{segment_num}")
                            print(f"Total: {self.total_chunks} chunks, {total_duration:.1f}s audio, {total_elapsed:.1f}s elapsed")
                            print()
                            
                            # Start new segment
                            self.current_segment_buffer = bytearray()
                            self.current_segment_start = now
                            segment_num += 1
                        
                    else:
                        # JSON frame = status message
                        try:
                            msg = json.loads(message)
                            
                            if msg.get('status') == 'snapshot_processed':
                                # New prompt applied
                                prompt = msg.get('prompt', '')
                                print(f"NEW PROMPT: {prompt[:80]}...")
                                
                            elif msg.get('status') == 'lyria_stream_started':
                                print(f"Lyria stream started: {msg.get('mode')}")
                                
                            elif msg.get('type') == 'lyria_playback_started':
                                print("Lyria playback started\n")
                                
                        except json.JSONDecodeError:
                            pass
                            
        except KeyboardInterrupt:
            print("\n\nStopped by user")
            
            # Save final segment if any
            if len(self.current_segment_buffer) > 0:
                filepath, duration = self.create_wav_file(
                    bytes(self.current_segment_buffer), 
                    segment_num
                )
                self.files_created += 1
                print(f"Saved final segment: {os.path.basename(filepath)} ({duration:.1f}s)")
            
        except websockets.exceptions.ConnectionClosed as e:
            print(f"\nWebSocket closed: {e}")
            
        except Exception as e:
            print(f"\nError: {e}")
            import traceback
            traceback.print_exc()
            
        finally:
            # Final stats
            if self.start_time:
                elapsed = (datetime.now() - self.start_time).total_seconds()
                total_duration = self.total_bytes / (48000 * 2 * 2)
                
                print("\n" + "=" * 70)
                print("Recording Summary")
                print("=" * 70)
                print(f"Files created: {self.files_created}")
                print(f"Audio chunks: {self.total_chunks}")
                print(f"Total audio duration: {total_duration:.1f} seconds ({total_duration/60:.1f} minutes)")
                print(f"Session duration: {elapsed:.1f} seconds ({elapsed/60:.1f} minutes)")
                print(f"Total data: {self.total_bytes / 1024 / 1024:.2f} MB")
                print(f"Output directory: {self.audio_dir}")
                print("=" * 70)


if __name__ == "__main__":
    recorder = ContinuousRecorder()
    asyncio.run(recorder.run())
