import asyncio
import json
import os
import sys
import time
import uuid
import websockets  # type: ignore
import wave

import requests

BASE_HTTP = "http://127.0.0.1:8000"
BASE_WS = "ws://127.0.0.1:8000"


def wait_for_server(timeout=10):
    start = time.time()
    while time.time() - start < timeout:
        try:
            print("Checking server...")
            r = requests.get(BASE_HTTP + "/videos", timeout=2)
            if r.status_code == 200:
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


async def run_ws_session(video, initial_prompt: str = "Test session prompt", query_text: str = "What are we looking at?", save_wav: bool = True, play_audio: bool = False):
    vid_id = video.get("id")
    vtype = (video.get("type") or "stream").lower()
    if vtype not in ("stream", "video"):
        # If something unexpected, default to stream (server will validate)
        vtype = "stream"

    session_id = os.environ.get("SESSION_ID") or uuid.uuid4().hex[:8]
    ws_url = f"{BASE_WS}/ws/session/{session_id}"

    print(f"Connecting to {ws_url} for id={vid_id} type={vtype}")

    audio_chunk_count = 0
    audio_buffer = bytearray()
    query_result = None
    heartbeat_count = 0

    async with websockets.connect(ws_url, max_size=None) as ws:
        # Send start message
        start_msg = {"type": "start", "source": vtype, "id": vid_id, "prompt": initial_prompt}
        # Optional runtime overrides from environment so we don't need server env
        lyria_url = os.environ.get("LYRIA_WS_URL")
        lyria_bearer = os.environ.get("LYRIA_BEARER") or os.environ.get("VERTEX_TOKEN") or os.environ.get("GOOGLE_OAUTH_ACCESS_TOKEN")
        lyria_append_key = os.environ.get("LYRIA_APPEND_KEY") or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        lyria_message_format = os.environ.get("LYRIA_MESSAGE_FORMAT")
        gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        gemini_model = os.environ.get("GEMINI_MODEL")

        if lyria_url:
            start_msg["lyria_url"] = lyria_url
        if lyria_bearer:
            start_msg["lyria_bearer"] = lyria_bearer
        if lyria_append_key:
            start_msg["lyria_append_key"] = lyria_append_key
        if lyria_message_format:
            start_msg["lyria_message_format"] = lyria_message_format
        if gemini_key:
            start_msg["gemini_api_key"] = gemini_key
        if gemini_model:
            start_msg["gemini_model"] = gemini_model
        await ws.send(json.dumps(start_msg))

        async def receiver():
            nonlocal audio_chunk_count, query_result, heartbeat_count
            try:
                while True:
                    msg = await ws.recv()
                    if isinstance(msg, bytes):
                        audio_chunk_count += 1
                        # Accumulate to buffer for optional save/play
                        audio_buffer.extend(msg)
                        if audio_chunk_count <= 5:
                            print(f"[audio] chunk #{audio_chunk_count} len={len(msg)}")
                    else:
                        try:
                            data = json.loads(msg)
                            mtype = data.get("type")
                            status = data.get("status")
                            if status == "session_started":
                                print(f"[json] session_started: {data}")
                            elif status == "lyria_stream_started":
                                mode = data.get("mode")
                                print(f"[json] lyria_stream_started (mode={mode})")
                            elif status == "snapshot_processed":
                                print(f"[json] snapshot_processed: prompt='{data.get('prompt')}'")
                            elif status == "heartbeat":
                                heartbeat_count += 1
                                if heartbeat_count <= 2:
                                    print("[json] heartbeat")
                            elif mtype == "prompt_set":
                                print(f"[json] prompt_set -> {data.get('prompt')}")
                            elif mtype == "query_result":
                                query_result = data
                                print(f"[json] query_result -> prompt='{data.get('prompt')}' text='{data.get('text')}'")
                            elif "error" in data:
                                print(f"[json] error -> {data}")
                            else:
                                print(f"[json] message -> {data}")
                        except json.JSONDecodeError:
                            print(f"[text] {msg}")
            except asyncio.CancelledError:
                # Expected during shutdown when the task is cancelled
                print("[receiver] cancelled")
                return
            except Exception as e:
                # websocket closing, timeout, etc.
                print(f"[receiver] done: {e}")

        recv_task = asyncio.create_task(receiver())

        # Let the stream start and audio flow for a bit
        # Adjust this to control how much audio is collected
        collection_time = float(os.environ.get("AUDIO_DURATION", "15.0"))  # Default 15 seconds
        await asyncio.sleep(collection_time)

        # Send a query while the session is running (optional, comment out to skip)
        if query_text:
            query_msg = {"type": "query", "text": query_text}
            print(f"Sending query: {query_text}")
            await ws.send(json.dumps(query_msg))
            await asyncio.sleep(2.0)  # Wait for response

        recv_task.cancel()
        try:
            await recv_task
        except asyncio.CancelledError:
            # Normal path when we cancel the receiver for shutdown
            pass
        except Exception:
            # Any other receiver error
            pass

    # Optional: save buffered audio to a WAV for quick sanity checks.
    # Lyria RealTime outputs raw PCM audio at 48kHz, 16-bit, STEREO
    if save_wav and audio_buffer:
        try:
            # Setup paths
            audio_dir = os.path.join(os.getcwd(), "audio")
            os.makedirs(audio_dir, exist_ok=True)
            basepath = os.path.join(audio_dir, f"ws_audio_{session_id}")
            
            # First, let's inspect the audio data to understand the format
            print(f"\n[DEBUG] Audio buffer analysis:")
            print(f"  Total bytes: {len(audio_buffer)}")
            print(f"  First 32 bytes (hex): {bytes(audio_buffer[:32]).hex()}")
            print(f"  First 16 bytes (ascii): {bytes(audio_buffer[:16])}")
            
            # Try to parse the entire buffer as JSON to see if it's still JSON
            try:
                json_str = bytes(audio_buffer).decode('utf-8')
                json_data = json.loads(json_str)
                
                # This shouldn't happen anymore - server should have extracted audio
                json_path = os.path.join(audio_dir, f"ws_audio_{session_id}_debug.json")
                with open(json_path, "w") as f:
                    json.dump(json_data, f, indent=2)
                print(f"\n[ERROR] Audio buffer is still JSON! Saved to: {json_path}")
                print(f"[ERROR] Server should extract audio from JSON, not forward raw JSON.")
                return 1
                
            except (UnicodeDecodeError, json.JSONDecodeError):
                # Not JSON - this is GOOD! It's actual raw audio after server processing
                # Lyria sends: audio/l16;rate=48000;channels=2
                # After server conversion: little-endian PCM, 48kHz, stereo, 16-bit
                out_path = basepath + ".wav"
                with wave.open(out_path, "wb") as wf:
                    wf.setnchannels(2)  # Stereo
                    wf.setsampwidth(2)  # 16-bit
                    wf.setframerate(48000)  # 48kHz
                    wf.writeframes(bytes(audio_buffer))
                
                total_bytes = len(audio_buffer)
                duration = total_bytes / (48000 * 2 * 2)  # rate * channels * bytes_per_sample
                print(f"\n✅ Saved audio as 48kHz stereo WAV: {out_path}")
                print(f"✅ Duration: {duration:.2f} seconds")
                print(f"✅ This should be REAL MUSIC now, not static!")
                
                if play_audio:
                    try:
                        import simpleaudio as sa
                        sa.WaveObject.from_wave_file(out_path).play()
                        print("Playing audio (non-blocking)...")
                    except Exception as e:
                        print(f"Audio play failed (install simpleaudio): {e}")
                        
        except Exception as e:
            print(f"Failed to save audio: {e}")
            import traceback
            traceback.print_exc()
            def detect_format(b: bytes) -> str:
                if b.startswith(b"RIFF") and b[8:12] == b"WAVE":
                    return "wav"
                if b.startswith(b"ID3") or (len(b) > 2 and b[0] == 0xFF and (b[1] & 0xE0) == 0xE0):
                    return "mp3"
                if b.startswith(b"OggS"):
                    return "ogg"
                # Check for Opus in Ogg container
                if b[0:4] == b"OggS" and b"OpusHead" in b[:100]:
                    return "opus"
                return "unknown"

            fmt = detect_format(bytes(audio_buffer))
            print(f"  Detected format: {fmt}")
            
            audio_dir = os.path.join(os.getcwd(), "audio")
            os.makedirs(audio_dir, exist_ok=True)
            basepath = os.path.join(audio_dir, f"ws_audio_{session_id}")

            if fmt == "wav":
                # Already a WAV file, save as-is
                out_path = basepath + ".wav"
                with open(out_path, "wb") as f:
                    f.write(bytes(audio_buffer))
                print(f"Saved pre-encoded WAV to: {out_path}")
                if play_audio:
                    try:
                        import simpleaudio as sa
                        sa.WaveObject.from_wave_file(out_path).play()
                        print("Playing audio (non-blocking)...")
                    except Exception as e:
                        print(f"Audio play failed (install simpleaudio): {e}")
            elif fmt in ("mp3", "ogg", "opus"):
                # Save encoded audio as-is
                ext = ".opus" if fmt == "opus" else f".{fmt}"
                out_path = basepath + ext
                with open(out_path, "wb") as f:
                    f.write(bytes(audio_buffer))
                print(f"Saved encoded audio to: {out_path}")
                print(f"NOTE: This is encoded audio. Use a media player like VLC to play it.")
                print(f"      Or decode it with ffmpeg: ffmpeg -i {out_path} {basepath}_decoded.wav")
            else:
                # Unknown format - save both raw and attempt PCM interpretation
                # First save the raw data
                raw_path = basepath + ".raw"
                with open(raw_path, "wb") as f:
                    f.write(bytes(audio_buffer))
                print(f"Saved raw audio data to: {raw_path}")
                
                # Try multiple PCM interpretations
                print(f"\nTrying multiple PCM format interpretations:")
                
                configs = [
                    {"rate": 48000, "channels": 1, "name": "48kHz_mono"},
                    {"rate": 48000, "channels": 2, "name": "48kHz_stereo"},
                    {"rate": 24000, "channels": 1, "name": "24kHz_mono"},
                    {"rate": 16000, "channels": 1, "name": "16kHz_mono"},
                ]
                
                for config in configs:
                    try:
                        out_path = basepath + f"_{config['name']}.wav"
                        with wave.open(out_path, "wb") as wf:
                            wf.setnchannels(config["channels"])
                            wf.setsampwidth(2)  # 16-bit
                            wf.setframerate(config["rate"])
                            wf.writeframes(bytes(audio_buffer))
                        total_bytes = len(audio_buffer)
                        bytes_per_sec = config["rate"] * 2 * config["channels"]
                        duration = total_bytes / bytes_per_sec
                        print(f"  ✓ Created {config['name']}: {out_path} (duration: {duration:.2f}s)")
                    except Exception as e:
                        print(f"  ✗ Failed {config['name']}: {e}")
                
                print(f"\nTry playing each WAV file to find which sounds correct!")
                
        except Exception as e:
            print(f"Failed to save audio: {e}")

    # Summary
    print("\n--- Summary ---")
    print(f"Audio chunks received: {audio_chunk_count}")
    if query_result:
        print("Query result prompt:", query_result.get("prompt"))
    else:
        print("No query_result received")

    # Return non-zero if no audio or no query result
    return 0 if (audio_chunk_count > 0 and query_result is not None) else 2


def main():
    if not wait_for_server():
        print("Server not available on", BASE_HTTP)
        sys.exit(1)

    r = requests.get(BASE_HTTP + "/videos", timeout=10)
    if r.status_code != 200:
        print("Failed to fetch /videos:", r.status_code, r.text)
        sys.exit(1)

    videos = r.json() or []
    if not videos:
        print("No videos returned from server")
        sys.exit(1)

    target_id = os.environ.get("VIDEO_ID") or (sys.argv[1] if len(sys.argv) > 1 else None)
    chosen = None
    if target_id:
        chosen = next((v for v in videos if v.get("id") == target_id), None)
        if not chosen:
            print(f"Requested VIDEO_ID '{target_id}' not found. Available ids: {[v.get('id') for v in videos]}")
            sys.exit(1)
    else:
        chosen = videos[0]

    print(f"Selected video id={chosen.get('id')} name={chosen.get('name')} type={chosen.get('type')}")

    rc = asyncio.run(run_ws_session(chosen))
    sys.exit(rc)


if __name__ == "__main__":
    main()
