import time

# Stubs for background processing: in production these would call Gemini and Lyria APIs

def process_upload(path: str, original_filename: str):
    print(f"Processing upload: {path} ({original_filename})")
    # Simulate extracting frames and calling Gemini for captions
    time.sleep(2)
    captions = ["A star field", "A streak from a satellite", "A bright object"]

    # Simulate sending captions to Lyria RealTime to generate audio
    time.sleep(1)
    audio_path = path + ".mp3"
    with open(audio_path, "wb") as f:
        f.write(b"FAKEAUDIO")

    print(f"Finished processing, audio: {audio_path}")
    return {"audio": audio_path, "captions": captions}
