import requests
import time

BASE = "http://127.0.0.1:8000"

def wait_for_server(timeout=10):
    start = time.time()
    while time.time() - start < timeout:
        try:
            r = requests.get(BASE + "/streams", timeout=2)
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
    r = requests.get(BASE + "/streams")
    print("streams ->", r.status_code, r.text)
    streams = r.json()
    if not streams:
        print("no streams")
        return
    stream_id = streams[0]['id']
    print("trying snapshot for", stream_id)
    r = requests.get(f"{BASE}/snapshot/stream/{stream_id}", stream=True, timeout=20)
    print("snapshot status", r.status_code)
    if r.status_code == 200:
        out = f"snapshot_{stream_id}.jpg"
        with open(out, "wb") as f:
            for chunk in r.iter_content(1024):
                f.write(chunk)
        print("saved", out)
    else:
        print(r.text)


if __name__ == '__main__':
    main()
