import os
import sys
import time
import requests

BASE = os.environ.get("API_BASE", "http://127.0.0.1:8000")
DEFAULT_FILE = os.environ.get("TEST_VIDEO", os.path.join(os.path.dirname(__file__), "I-ve Accepted_2024.mp4"))


def pick_test_video() -> str | None:
    """Pick a local test video to upload.

    Priority:
    1) TEST_VIDEO env var, if it exists
    2) Default file 'I-ve Accepted_2024.mp4' next to this script, if it exists
    3) Any .mp4 in this directory (pick the most recently modified)
    """
    # 1) env
    env_path = os.environ.get("TEST_VIDEO")
    if env_path and os.path.exists(env_path):
        return env_path

    # 2) default name next to script
    script_dir = os.path.dirname(__file__)
    default_path = os.path.join(script_dir, "I-ve Accepted_2024.mp4")
    if os.path.exists(default_path):
        return default_path

    # 3) any .mp4 in script dir
    mp4s = []
    try:
        for name in os.listdir(script_dir):
            full = os.path.join(script_dir, name)
            if os.path.isfile(full) and name.lower().endswith(".mp4"):
                mp4s.append(full)
    except Exception:
        mp4s = []
    if mp4s:
        # pick newest by mtime
        mp4s.sort(key=lambda p: os.path.getmtime(p), reverse=True)
        return mp4s[0]
    return None


def wait_for_server(timeout: int = 15) -> bool:
    start = time.time()
    while time.time() - start < timeout:
        try:
            r = requests.get(f"{BASE}/videos", timeout=3)
            if r.status_code == 200:
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


def main():
    if not wait_for_server():
        print("Server not available on", BASE)
        sys.exit(1)

    path = pick_test_video()
    if not path:
        print("No test video found.")
        print("Options:")
        print(" - Set TEST_VIDEO env var to a local .mp4 path")
        print(" - Or place an .mp4 in:", os.path.dirname(__file__))
        print(" - Or provide 'I-ve Accepted_2024.mp4' next to this script")
        sys.exit(1)
    print("Using test video:", path)

    # Upload file
    with open(path, "rb") as f:
        files = {"file": (os.path.basename(path), f, "video/mp4")}
        data = {"name": "Test Upload Video"}
        print("Uploading:", path, "with name:", data["name"])
        r = requests.post(f"{BASE}/upload/file", files=files, data=data, timeout=120)
    if r.status_code != 200:
        print("Upload failed:", r.status_code, r.text)
        sys.exit(1)

    info = r.json()
    upload_id = info.get("id")
    print("Uploaded id:", upload_id)

    # Snapshot uploaded video (no second param)
    s = requests.get(f"{BASE}/snapshot/upload/{upload_id}", timeout=60)
    print("Snapshot status:", s.status_code)
    if s.status_code != 200:
        print(s.text)
        sys.exit(1)


if __name__ == "__main__":
    main()
