"""
Continuous streaming test client - demonstrates that backend streams indefinitely.

This client will:
1. Connect to the backend WebSocket
2. Start streaming music based on a video
3. Play audio in real-time using PyAudio
4. Print status updates (prompts, heartbeats)
5. Continue indefinitely until Ctrl+C

Usage:
    python continuous_test_client.py

Requirements:
    pip install websockets pyaudio
"""

import asyncio
import json
import os
import sys
import websockets
import pyaudio
from datetime import datetime


# Configuration
WS_URL = "ws://localhost:8000/ws/session/continuous-test"
VIDEO_SOURCE = "stream"  # or "video"
VIDEO_ID = "jfKfPfyJRdk"  # Default livestream
INITIAL_PROMPT = "Ambient, atmospheric music with gentle melodies"


async def continuous_streaming_client():
    """
    Connect to backend and stream audio continuously.
    """
    print("🎵 Continuous Streaming Test Client")
    print("=" * 60)
    print(f"Connecting to: {WS_URL}")
    print(f"Video: {VIDEO_SOURCE}/{VIDEO_ID}")
    print(f"Initial prompt: {INITIAL_PROMPT}")
    print("=" * 60)
    
    # Setup PyAudio for real-time playback
    p = pyaudio.PyAudio()
    stream = p.open(
        format=pyaudio.paInt16,  # 16-bit samples
        channels=2,               # Stereo
        rate=48000,              # 48kHz
        output=True,
        frames_per_buffer=2048   # Buffer size
    )
    
    audio_chunks_received = 0
    total_audio_bytes = 0
    start_time = datetime.now()
    
    try:
        async with websockets.connect(WS_URL) as ws:
            print("✅ WebSocket connected")
            
            # Start the session
            start_message = {
                "type": "start",
                "source": VIDEO_SOURCE,
                "id": VIDEO_ID,
                "prompt": INITIAL_PROMPT
            }
            await ws.send(json.dumps(start_message))
            print(f"📤 Sent start message: {start_message}")
            
            print("\n🎧 Streaming audio... Press Ctrl+C to stop\n")
            
            # Receive and play messages continuously
            async for message in ws:
                if isinstance(message, bytes):
                    # Binary frame = audio chunk
                    audio_chunks_received += 1
                    total_audio_bytes += len(message)
                    
                    # Calculate stats
                    elapsed = (datetime.now() - start_time).total_seconds()
                    duration = total_audio_bytes / (48000 * 2 * 2)  # 48kHz, stereo, 16-bit
                    
                    # Print stats every 10 chunks (~20 seconds)
                    if audio_chunks_received % 10 == 0:
                        print(f"🎵 Chunks: {audio_chunks_received} | "
                              f"Audio: {duration:.1f}s | "
                              f"Elapsed: {elapsed:.1f}s | "
                              f"Data: {total_audio_bytes / 1024 / 1024:.2f} MB")
                    
                    # Play audio immediately
                    try:
                        stream.write(message)
                    except Exception as e:
                        print(f"⚠️  Audio playback error: {e}")
                        
                else:
                    # JSON frame = status message
                    try:
                        msg = json.loads(message)
                        msg_type = msg.get('type') or msg.get('status')
                        
                        if msg.get('status') == 'snapshot_processed':
                            # New prompt applied
                            prompt = msg.get('prompt', '')
                            print(f"\n🎼 NEW PROMPT: {prompt[:80]}...")
                            
                        elif msg.get('status') == 'lyria_stream_started':
                            print(f"✅ Lyria stream started: {msg.get('mode')}")
                            
                        elif msg.get('type') == 'lyria_playback_started':
                            print("▶️  Lyria playback started")
                            
                        elif msg.get('status') == 'heartbeat':
                            # Just update timestamp (don't spam console)
                            pass
                            
                        else:
                            # Print other messages
                            print(f"📩 {msg}")
                            
                    except json.JSONDecodeError as e:
                        print(f"⚠️  JSON decode error: {e}")
                        
    except KeyboardInterrupt:
        print("\n\n⏹️  Stopped by user")
        
    except websockets.exceptions.ConnectionClosed as e:
        print(f"\n❌ WebSocket closed: {e}")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        
    finally:
        # Cleanup
        print("\n🧹 Cleaning up...")
        stream.stop_stream()
        stream.close()
        p.terminate()
        
        # Final stats
        elapsed = (datetime.now() - start_time).total_seconds()
        duration = total_audio_bytes / (48000 * 2 * 2)
        
        print("\n" + "=" * 60)
        print("📊 Final Statistics")
        print("=" * 60)
        print(f"Audio chunks received: {audio_chunks_received}")
        print(f"Total audio duration: {duration:.1f} seconds")
        print(f"Total data received: {total_audio_bytes / 1024 / 1024:.2f} MB")
        print(f"Session duration: {elapsed:.1f} seconds")
        print(f"Average throughput: {(total_audio_bytes / 1024) / elapsed:.2f} KB/s")
        print("=" * 60)


async def interactive_client():
    """
    Interactive client that allows sending queries during playback.
    """
    print("🎵 Interactive Continuous Streaming Client")
    print("=" * 60)
    print(f"Connecting to: {WS_URL}")
    print(f"Video: {VIDEO_SOURCE}/{VIDEO_ID}")
    print(f"Initial prompt: {INITIAL_PROMPT}")
    print("=" * 60)
    
    # Setup PyAudio
    p = pyaudio.PyAudio()
    stream = p.open(
        format=pyaudio.paInt16,
        channels=2,
        rate=48000,
        output=True,
        frames_per_buffer=2048
    )
    
    audio_chunks_received = 0
    
    try:
        async with websockets.connect(WS_URL) as ws:
            print("✅ WebSocket connected")
            
            # Start session
            await ws.send(json.dumps({
                "type": "start",
                "source": VIDEO_SOURCE,
                "id": VIDEO_ID,
                "prompt": INITIAL_PROMPT
            }))
            
            print("\n🎧 Streaming audio... Type queries to steer the music!\n")
            print("Commands:")
            print("  - Type any text to send as a query (e.g., 'make it more energetic')")
            print("  - Type 'quit' or press Ctrl+C to exit")
            print()
            
            # Background task to receive messages
            async def receive_loop():
                nonlocal audio_chunks_received
                async for message in ws:
                    if isinstance(message, bytes):
                        audio_chunks_received += 1
                        if audio_chunks_received % 10 == 0:
                            print(f"🎵 {audio_chunks_received} chunks received...")
                        stream.write(message)
                    else:
                        msg = json.loads(message)
                        if msg.get('status') == 'snapshot_processed':
                            print(f"\n🎼 NEW PROMPT: {msg.get('prompt', '')[:80]}...")
                            print("> ", end='', flush=True)
            
            # Start receiver
            recv_task = asyncio.create_task(receive_loop())
            
            # Input loop (simplified - in real app use aioconsole)
            print("\n> ", end='', flush=True)
            
            # For simplicity, just run receiver until Ctrl+C
            # In a real interactive client, use aioconsole for async input
            await recv_task
            
    except KeyboardInterrupt:
        print("\n\n⏹️  Stopped by user")
    finally:
        stream.stop_stream()
        stream.close()
        p.terminate()


if __name__ == "__main__":
    # Choose mode
    if len(sys.argv) > 1 and sys.argv[1] == "--interactive":
        asyncio.run(interactive_client())
    else:
        asyncio.run(continuous_streaming_client())
