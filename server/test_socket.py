import asyncio
import json
import os
import sys
import time
import uuid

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


async def run_ws_session(video, initial_prompt: str = "Test session prompt", query_text: str = "What are we looking at?"):
    try:
        import websockets  # type: ignore
    except Exception:
        print("This test requires the 'websockets' package. Install it with: pip install websockets")
        return 1

    vid_id = video.get("id")
    vtype = (video.get("type") or "stream").lower()
    if vtype not in ("stream", "video"):
        # If something unexpected, default to stream (server will validate)
        vtype = "stream"

    session_id = os.environ.get("SESSION_ID") or uuid.uuid4().hex[:8]
    ws_url = f"{BASE_WS}/ws/session/{session_id}"

    print(f"Connecting to {ws_url} for id={vid_id} type={vtype}")

    audio_chunk_count = 0
    query_result = None
    heartbeat_count = 0

    async with websockets.connect(ws_url, max_size=None) as ws:
        # Send start message
        start_msg = {"type": "start", "source": vtype, "id": vid_id, "prompt": initial_prompt}
        await ws.send(json.dumps(start_msg))

        async def receiver():
            nonlocal audio_chunk_count, query_result, heartbeat_count
            try:
                while True:
                    msg = await ws.recv()
                    if isinstance(msg, bytes):
                        audio_chunk_count += 1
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
                                print(f"[json] lyria_stream_started")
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
        await asyncio.sleep(3.0)

        # Send a query while the session is running
        query_msg = {"type": "query", "text": query_text}
        print(f"Sending query: {query_text}")
        await ws.send(json.dumps(query_msg))

        # Wait a little to receive the query_result and more audio
        await asyncio.sleep(5.0)

        # Try a prompt update to see immediate Lyria application
        new_prompt = initial_prompt + " (softer, more atmospheric)"
        print(f"Updating prompt: {new_prompt}")
        await ws.send(json.dumps({"type": "set_prompt", "prompt": new_prompt}))

        await asyncio.sleep(3.0)

        recv_task.cancel()
        try:
            await recv_task
        except asyncio.CancelledError:
            # Normal path when we cancel the receiver for shutdown
            pass
        except Exception:
            # Any other receiver error
            pass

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
