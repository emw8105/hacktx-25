# Testing Continuous Music Streaming

Your system now has enhanced testing to verify continuous streaming with smooth transitions!

## Quick Start

```bash
cd server

# Make sure backend is running in another terminal
python main.py

# Run the enhanced test (45 seconds, shows ~3 transitions)
python test_socket.py
```

## What the Test Does

The enhanced `test_socket.py` now:

1. ✅ **Waits for first audio** (accounts for Gemini analysis time)
2. ✅ **Collects 45 seconds by default** (enough to see 3 transitions)
3. ✅ **Shows progress every 5 seconds**
4. ✅ **Highlights new prompts** with visual separators
5. ✅ **Saves timestamped WAV file** for verification
6. ✅ **Shows detailed summary** with transition info

## Expected Console Output

```
🎵 CONTINUOUS MODE TEST
============================================================
Duration: 45s
Expected behavior:
  - Initial music starts (based on first frame)
  - ~15s: Backend captures new frame → Gemini analyzes → new prompt
  - Music should transition smoothly to match new prompt
  - ~30s: Another frame capture → music transitions again
  - ~45s: Test completes

Watch for 'snapshot_processed' messages showing new prompts!
============================================================

[progress] 5s elapsed | 3 audio chunks | Waiting for transitions...
[progress] 10s elapsed | 5 audio chunks | Waiting for transitions...

============================================================
🎼 NEW MUSIC PROMPT APPLIED!
============================================================
Create a smooth jazz piece that reflects the following:
  - Initial Tranquility: Start with a very mellow sound...
  - Tempo: Keep the tempo slow to medium, perhaps around 60-80 bpm...
============================================================

[progress] 20s elapsed | 10 audio chunks | Waiting for transitions...
[progress] 25s elapsed | 12 audio chunks | Waiting for transitions...

============================================================
🎼 NEW MUSIC PROMPT APPLIED!
============================================================
Upbeat electronic music with driving beats and synth melodies...
============================================================

[progress] 35s elapsed | 17 audio chunks | Waiting for transitions...
[progress] 40s elapsed | 20 audio chunks | Waiting for transitions...
[progress] 45s elapsed | 22 audio chunks | Waiting for transitions...

============================================================
📊 TEST SUMMARY
============================================================
Audio chunks received: 22
Total audio duration: 44.0 seconds
Total data received: 8448.0 KB

🎼 Transition Test Results:
  - Expected ~3 frame captures during 45s test
  - Check logs above for 'snapshot_processed' messages
  - Each should show a different music prompt
  - Music should have transitioned smoothly between styles

✅ Test complete! Check the audio file to verify:
  1. Music quality is good (not static)
  2. You can hear smooth transitions between styles
  3. Duration is close to 45s
============================================================
```

## Test Durations

### 15 Seconds (Quick Test)
```bash
AUDIO_DURATION=15 python test_socket.py
```
- Shows: 1 transition
- Best for: Quick verification that system works

### 45 Seconds (Default)
```bash
python test_socket.py
```
- Shows: ~3 transitions
- Best for: Verifying continuous streaming and transitions

### 90 Seconds (Full Test)
```bash
AUDIO_DURATION=90 python test_socket.py
```
- Shows: ~6 transitions
- Best for: Testing long-form streaming behavior

### 180 Seconds (3 Minutes)
```bash
AUDIO_DURATION=180 python test_socket.py
```
- Shows: ~12 transitions
- Best for: Production-like testing

## What to Listen For

When playing the generated WAV file:

✅ **Initial Music** (0-15s)
- Should match the video content (e.g., spacey/ambient for ISS)
- Quality should be clear, not static

✅ **First Transition** (~15s mark)
- Music should gradually evolve
- No abrupt cuts or silence
- New style emerges over ~5 seconds

✅ **Subsequent Transitions** (every ~15s)
- Each should adapt to new frame analysis
- Transitions should be smooth and musical
- No artifacts or quality degradation

## Troubleshooting

### No transitions seen in logs
**Problem:** Only one prompt shown, no "snapshot_processed" messages  
**Solution:** 
- Increase `AUDIO_DURATION` to at least 30 seconds
- Check backend logs for frame capture errors
- Verify backend `interval = 15.0` in main.py

### Music doesn't change style
**Problem:** All music sounds the same  
**Solution:**
- Check that different prompts are being sent (look for "NEW MUSIC PROMPT APPLIED")
- Transitions take 5-10 seconds to complete
- Try with more distinct video content (e.g., action video vs calm video)

### Audio file duration is shorter than expected
**Problem:** 45-second test only produces 30 seconds of audio  
**Solution:** This is now fixed! Test waits for first audio before starting timer

### Connection closes early
**Problem:** WebSocket disconnects before test completes  
**Solution:**
- Check backend is running (`python main.py` in another terminal)
- Verify video source is accessible
- Check for errors in backend logs

## Output Files

Files are saved in `server/audio/` with format:
```
music_20251019_143052_abc123.wav
```

Where:
- `20251019` = Date (YYYY-MM-DD)
- `143052` = Time (HH:MM:SS)
- `abc123` = Session ID

Files are automatically sorted chronologically!

## Advanced Testing

### Test Different Videos

```bash
# Gaming stream (should be energetic)
VIDEO_ID=gaming_stream_id python test_socket.py

# Nature documentary (should be calm)
VIDEO_ID=nature_doc_id python test_socket.py

# News broadcast (should be professional)
VIDEO_ID=news_stream_id python test_socket.py
```

### Test with Custom Prompts

```bash
# Start with specific style
VIDEO_ID=iss python test_socket.py
# Then backend will adjust based on actual content
```

### Compare Multiple Runs

```bash
# Run 3 tests in succession
for i in 1 2 3; do
    echo "Run $i"
    python test_socket.py
    sleep 5
done

# Compare the generated files
ls -lh audio/music_*.wav
```

## Next Steps

Once you've verified continuous streaming works:

1. **Try `continuous_recorder.py`** for infinite recording with segments
2. **Try `continuous_test_client.py`** for real-time playback via PyAudio
3. **Build your frontend** using the WebSocket API (see `CONTINUOUS_STREAMING_GUIDE.md`)

## Summary

✅ Enhanced test client verifies continuous streaming  
✅ Shows ~3 transitions in 45-second default test  
✅ Highlights new prompts with visual separators  
✅ Saves timestamped WAV files for verification  
✅ Provides detailed summary of test results  

Your system is ready for continuous music generation! 🎵
