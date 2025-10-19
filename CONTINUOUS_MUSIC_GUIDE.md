# Continuous Music Generation - How It Works

## Overview

Your system **already supports continuous, infinite music streaming!** The backend has no time limits. Here's how it works:

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                  CONTINUOUS MUSIC FLOW                       │
└─────────────────────────────────────────────────────────────┘

TIME: 0s ───────────► 15s ───────────► 30s ───────────► 45s ──►∞

      ┌──────────┐        ┌──────────┐        ┌──────────┐
      │ Frame 1  │        │ Frame 2  │        │ Frame 3  │
      │ Gemini   │        │ Gemini   │        │ Gemini   │
      │ Analysis │        │ Analysis │        │ Analysis │
      └─────┬────┘        └─────┬────┘        └─────┬────┘
            │                   │                   │
            ▼ Prompt 1          ▼ Prompt 2         ▼ Prompt 3
      ┌─────────────────────────────────────────────────────┐
      │         Lyria WebSocket (Continuous Stream)         │
      │  🎵───────────🎵───────────🎵───────────🎵──────►   │
      │    Smooth Transitions Between Prompts               │
      └─────────────────────────────────────────────────────┘
            │                   │                   │
            ▼                   ▼                   ▼
      Audio Chunks        Audio Chunks        Audio Chunks
      (2s each)           (2s each)           (2s each)
```

## How It Works

### Backend (main.py)

**Already Implemented!** ✅

1. **Initial Start:**
   - Captures first frame immediately
   - Analyzes with Gemini → detailed music prompt
   - Sends prompt to Lyria
   - Calls `play()` to start generation
   - Audio starts flowing (~2 seconds per chunk)

2. **Continuous Loop (every 15 seconds):**
   ```python
   while True:
       frame = capture_frame()
       prompt = gemini_analyze_image(frame)
       lyria_apply_prompt(stream, prompt)  # ← Music transitions smoothly!
       await asyncio.sleep(15)
   ```

3. **Audio Forwarding (continuous):**
   ```python
   async def _forward_audio():
       async for chunk in audio_gen:
           await websocket.send_bytes(chunk)  # ← Runs forever
   ```

**Key Points:**
- ✅ No time limits
- ✅ Runs indefinitely until WebSocket closes
- ✅ New prompts applied every 15 seconds
- ✅ Music transitions **smoothly** (not abruptly)
- ✅ User queries can steer music anytime

### Lyria's Behavior

When you send a new prompt via `lyria_apply_prompt()`:
- Lyria **doesn't restart** the music
- It **gradually transitions** to match the new description
- Audio stream continues uninterrupted
- Takes a few seconds to fully adapt

**Example:**
```
Time 0s:   "Ambient, spacey, floating music"
           🎵 ~~~~ gentle ~~~~ floating ~~~~

Time 15s:  "Energetic, upbeat electronic beats"
           🎵 ~~~~ building ~~~~ pulsing ~~~~
           
Time 30s:  "Dark, mysterious, slow tempo"
           🎵 ~~~~ dimming ~~~~ slowing ~~~~
```

## Client Options

### Option 1: Test Client (Fixed Duration)

**File:** `test_socket.py`

```bash
# Collect 15 seconds of audio
python test_socket.py

# Collect 30 seconds
AUDIO_DURATION=30 python test_socket.py

# Collect 2 minutes
AUDIO_DURATION=120 python test_socket.py
```

**Output:** Single WAV file with timestamp:
- `music_20251019_143052_abc123.wav`

**Best for:** Testing, quick verification

---

### Option 2: Real-time Playback (Infinite)

**File:** `continuous_test_client.py`

```bash
python continuous_test_client.py
```

**Behavior:**
- ✅ Plays audio in real-time via PyAudio
- ✅ Runs indefinitely (Ctrl+C to stop)
- ✅ Prints statistics every 10 chunks
- ✅ Shows new prompts as they're applied

**Output:** No files (live playback only)

**Best for:** 
- Live listening while testing
- Monitoring continuous streaming
- Verifying music transitions

---

### Option 3: Continuous Recorder (Infinite + Save)

**File:** `continuous_recorder.py` ← **NEW!**

```bash
# Record indefinitely, save 60-second segments
python continuous_recorder.py

# Custom segment length (30 seconds)
SEGMENT_LENGTH=30 python continuous_recorder.py

# Custom video
VIDEO_ID=your_video VIDEO_SOURCE=stream python continuous_recorder.py
```

**Behavior:**
- ✅ Records indefinitely
- ✅ Saves audio in timestamped segments
- ✅ Each file = 60 seconds (configurable)
- ✅ Files named: `music_20251019_143052_seg001.wav`
- ✅ Continues creating new files forever
- ✅ Shows prompts and statistics

**Output:** Multiple WAV files:
```
audio/
  music_20251019_143000_seg001.wav  (60s)
  music_20251019_143100_seg002.wav  (60s)
  music_20251019_143200_seg003.wav  (60s)
  music_20251019_143300_seg004.wav  (60s)
  ...
```

**Best for:**
- Production use
- Creating long-form music collections
- Background music generation
- Archiving generated music

---

## Seamless Transitions

**Q: How does the music transition between prompts?**

Lyria handles this internally:
1. You send a new prompt every 15 seconds
2. Lyria **gradually adapts** the music
3. No hard cuts or stops
4. Transition takes ~2-5 seconds

**Example Timeline:**
```
0:00 - Prompt: "Ambient space music"
       🎵 Gentle, floating, ethereal sounds

0:15 - New Prompt: "Upbeat electronic with beats"
       🎵 Still ambient, but rhythm building...

0:18 - 🎵 Tempo increasing, percussion entering...

0:20 - 🎵 Now fully energetic electronic!

0:30 - New Prompt: "Calm piano, melancholic"
       🎵 Electronic fading, piano emerging...

0:35 - 🎵 Mostly piano now, slow and emotional
```

**Technical Details:**
- Each prompt update sends `client_content.weightedPrompts`
- Lyria's internal model smoothly interpolates
- `temperature=0.7` allows creative transitions
- Audio chunks continue flowing uninterrupted

---

## Configuration

### Timing

**Frame capture interval:** 15 seconds (default)
- Configurable in `main.py`, line ~429: `interval = 15.0`
- Shorter = more responsive, but more API calls
- Longer = fewer updates, lower costs

**Segment length:** 60 seconds (default)
- Only for `continuous_recorder.py`
- Configurable via `SEGMENT_LENGTH` env var

### Music Generation

**BPM:** 80 (default)
- Configurable in `main.py`, line ~327: `bpm=80`
- Or send `{"type": "set_config", "bpm": 120}` from client

**Temperature:** 0.7 (default)
- Controls creativity/randomness
- 0.0 = very predictable
- 1.0 = very creative
- 0.7 = balanced

---

## Usage Examples

### Example 1: Record 5 minutes of ISS livestream music

```bash
cd server
python continuous_recorder.py
# Wait 5 minutes, then Ctrl+C
```

**Result:** 5 files (60s each) = 5 minutes of space-themed music

---

### Example 2: Live DJ - change prompts in real-time

Terminal 1:
```bash
python continuous_test_client.py
```

Terminal 2:
```bash
# Send custom prompts while it's playing
curl -X POST localhost:8000/ws/session/continuous-test \
  -H "Content-Type: application/json" \
  -d '{"type": "query", "text": "Make it more energetic!"}'
```

---

### Example 3: Create background music for a 1-hour video

```bash
# Record for 1 hour
SEGMENT_LENGTH=60 python continuous_recorder.py
# Wait 60 minutes, then Ctrl+C

# You'll get 60 files, each 60 seconds
# Concatenate them:
ffmpeg -i "concat:music_*_seg*.wav" -c copy full_music.wav
```

---

## Technical Specs

### Audio Format
- **Sample Rate:** 48000 Hz
- **Channels:** 2 (stereo)
- **Bit Depth:** 16-bit
- **Format:** L16 PCM (big-endian, no decoding needed)
- **Chunk Size:** ~384KB (2 seconds)

### Bandwidth
- ~192 KB/s per session
- ~1.5 Mbps
- ~700 MB per hour

### Latency
- Frame capture: ~0.5s
- Gemini analysis: ~2-3s
- Lyria response: ~1-2s
- **Total:** ~15-17 seconds from video event to music change

---

## Troubleshooting

### Music doesn't transition
- **Check:** Backend logs should show "Sent prompt" every 15s
- **Solution:** Ensure periodic loop is running in `main.py`

### Audio has gaps
- **Check:** Network stability
- **Solution:** Increase buffer size in PyAudio (`frames_per_buffer=4096`)

### Files are too short
- **Check:** `SEGMENT_LENGTH` setting
- **Solution:** Increase to 120 or 180 seconds

### Music ignores new prompts
- **Check:** Prompts are being sent (look for `[lyria] Sent prompt` in logs)
- **Solution:** Wait 10-15 seconds for transition to complete

---

## Summary

✅ **Your backend already supports continuous, infinite streaming!**
✅ **Music transitions smoothly every 15 seconds**
✅ **Three client options: test (fixed), playback (infinite), recorder (infinite + save)**
✅ **No modifications needed to backend - it's ready!**

Just run:
```bash
python continuous_recorder.py
```

And you'll have continuous music generation with timestamped files! 🎵
