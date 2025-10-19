import os
import requests
import time

BASE = "http://127.0.0.1:8000"


def wait_for_server(timeout=10):
    start = time.time()
    while time.time() - start < timeout:
        try:
            r = requests.get(BASE + "/videos", timeout=2)
            if r.status_code == 200:
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


def main():
    if not wait_for_server():
        print("Server not available on", BASE)
        return

    r = requests.get(BASE + "/videos")
    print("videos ->", r.status_code)
    if r.status_code != 200:
        print(r.text)
        return

    videos = r.json()
    if not videos:
        print("no videos returned")
        return

    # Prefer a stream entry for snapshotting
    stream_entry = None
    for v in videos:
        if v.get("type") == "stream":
            stream_entry = v
            break
    if not stream_entry:
        stream_entry = videos[0]

    video_id = stream_entry["id"]
    print(f"requesting snapshot for {video_id} (type={stream_entry.get('type')})")

    endpoint = f"{BASE}/snapshot/stream/{video_id}"
    resp = requests.get(endpoint, timeout=30)
    print("snapshot status", resp.status_code)
    if resp.status_code == 200:
        data = resp.content
        print("snapshot data size:", len(data))
    else:
        print(resp.text)


if __name__ == '__main__':
    main()
