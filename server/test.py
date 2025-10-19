import os
import sys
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

    # can either run "python test.py <VIDEO_ID>" or set VIDEO_ID env var, or it will select the ISS stream by default (which is videos[0])
    target_id = os.environ.get("VIDEO_ID") or (sys.argv[1] if len(sys.argv) > 1 else None)
    chosen = None
    if target_id:
        chosen = next((v for v in videos if v.get("id") == target_id), None)
        if not chosen:
            print(f"Requested VIDEO_ID '{target_id}' not found. Available ids: {[v.get('id') for v in videos]}")
            return
    else:
        chosen = videos[0] # Default: pick the first entry

    video_id = chosen["id"]
    print(f"requesting snapshot for {video_id} (type={chosen.get('type')})")

    endpoint = f"{BASE}/snapshot/videos/{video_id}"
    resp = requests.get(endpoint, timeout=30)
    print("snapshot status", resp.status_code)
    if resp.status_code == 200:
        data = resp.content
        print("snapshot data size:", len(data))
    else:
        print(resp.text)


if __name__ == '__main__':
    main()
