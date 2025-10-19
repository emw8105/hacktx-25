HackTX-25 Backend - Live Music Generation System 🎵
===================================================

This backend generates **real-time music** based on live video streams using:
- **Gemini 2.0 Flash** for image analysis
- **Lyria RealTime** for AI music generation via WebSocket
- **FastAPI/Starlette** for continuous audio streaming

## System Architecture

```
YouTube/VOD Stream → Frame Capture (15s intervals) → Gemini Analysis
                                                            ↓
                                                      Music Prompt
                                                            ↓
Frontend ← WebSocket Audio Stream ← Lyria RealTime (continuous)
```

**Key Features:**
- ✅ Continuous music streaming (infinite, no time limits)
- ✅ Smart transitions every 15 seconds based on video content
- ✅ Real-time user queries to steer music
- ✅ 48kHz stereo audio output
- ✅ Timestamped recordings

## What's Here

### Core Files
- **`main.py`** – FastAPI WebSocket server with continuous streaming
- **`gemini.py`** – Gemini 2.0 Flash + Lyria RealTime integration
- **`utils.py`** – Video frame capture (yt-dlp + ffmpeg)
- **`requirements.txt`** – Python dependencies

### Test Clients
- **`test_socket.py`** – Enhanced test client (45s, shows transitions)
- **`continuous_test_client.py`** – Infinite streaming with PyAudio playback
- **`continuous_recorder.py`** – Infinite recording with segmented files

### Other
- **`lyria_client.py`** – Deprecated REST API client (not used)
- **`test.py`** – Basic API smoke tests
- **`test_upload.py`** – Upload endpoint tests

## Quick Start

### Prerequisites
- Python 3.8+
- ffmpeg (installed and in PATH)
- Google AI API key for Gemini + Lyria

### Setup

**1. Create virtual environment (recommended)**
```powershell
cd server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**2. Install dependencies**
```powershell
pip install -r requirements.txt
```

**3. Configure API key**
```powershell
# Set your Gemini API key (required)
$env:GEMINI_API_KEY = "your-api-key-here"

# Get your key from: https://aistudio.google.com/apikey
```

**4. Install ffmpeg (if needed)**
```powershell
# Using Chocolatey
choco install ffmpeg

# Or download from: https://ffmpeg.org/download.html
```

**5. Run the backend**
```powershell
python main.py
# Server starts on http://localhost:8000
```

**6. Test it!**
```powershell
# In another terminal
python test_socket.py

# Output: music_YYYYMMDD_HHMMSS_sessionid.wav (45 seconds with ~3 transitions)
```

### Verify Setup
```powershell
# Check API key is set
echo $env:GEMINI_API_KEY

# Check ffmpeg is installed
ffmpeg -version

# Check server is running
curl http://127.0.0.1:8000/videos
```

## API Endpoints

### REST Endpoints

**`GET /videos`**
- Returns list of demo videos/streams
- Example: `curl http://localhost:8000/videos`

**`GET /snapshot/videos/{video_id}`**
- Captures single JPEG frame from video/stream
- Requires `yt-dlp` and `ffmpeg`
- Returns: JPEG image

### WebSocket Endpoint

**`WS /ws/session/{session_id}`**

The main continuous streaming endpoint. Connects to Lyria RealTime and streams audio indefinitely.

**Client → Server Messages:**

```json
// Start session
{
  "type": "start",
  "source": "stream" | "video" | "upload",
  "id": "video_id",
  "prompt": "Optional initial music description"
}

// Send query to steer music
{
  "type": "query",
  "text": "Make it more energetic"
}

// Update music config
{
  "type": "set_config",
  "bpm": 120,
  "temperature": 0.8
}

// Playback control
{
  "type": "control",
  "action": "play" | "pause" | "stop"
}

// Keep-alive
{"type": "ping"}
```

**Server → Client Messages:**

```json
// Binary frames: Raw PCM audio (48kHz, stereo, 16-bit)
// Each chunk ~384KB (2 seconds of audio)

// JSON status messages:
{"status": "lyria_stream_started", "mode": "lyria-realtime-ws"}
{"type": "lyria_playback_started"}
{"status": "snapshot_processed", "prompt": "Detailed music prompt..."}
{"status": "heartbeat"}
{"error": "Error message if something fails"}
```

## Usage Examples

### Test Client (45 seconds, shows transitions)
```powershell
python test_socket.py

# Custom duration (90 seconds)
$env:AUDIO_DURATION = "90"
python test_socket.py
```

**Output:** `music_20251019_143052_abc123.wav`

### Continuous Playback (Infinite, real-time)
```powershell
python continuous_test_client.py
# Plays audio in real-time via PyAudio
# Press Ctrl+C to stop
```

### Continuous Recorder (Infinite, segmented files)
```powershell
python continuous_recorder.py
# Saves 60-second segments continuously
# Press Ctrl+C to stop

# Custom segment length
$env:SEGMENT_LENGTH = "30"
python continuous_recorder.py
```

**Output:** Multiple files:
```
audio/music_20251019_143000_seg001.wav
audio/music_20251019_143100_seg002.wav
audio/music_20251019_143200_seg003.wav
...
```

## How It Works

### Continuous Streaming Flow

```
Time 0s:   Capture frame → Gemini → "Spacey ambient music"
           🎵 ~~~~ gentle floating sounds ~~~~

Time 15s:  Capture frame → Gemini → "Upbeat energetic beats"
           🎵 ~~~~ transitioning to energetic ~~~~

Time 30s:  Capture frame → Gemini → "Calm piano melodies"
           🎵 ~~~~ smoothly shifting to piano ~~~~

... continues forever until WebSocket closes
```

**Key Points:**
1. Initial frame analyzed with Gemini BEFORE music starts
2. Music prompt applied to Lyria RealTime
3. Audio streams continuously (no time limits)
4. Every 15 seconds: new frame → Gemini → new prompt → smooth transition
5. User queries can steer music anytime

### Audio Format

- **Sample Rate:** 48000 Hz
- **Channels:** 2 (stereo)
- **Bit Depth:** 16-bit
- **Format:** L16 PCM (big-endian, works as-is on Windows)
- **Chunk Size:** ~384KB (2 seconds per chunk)
- **Bandwidth:** ~192 KB/s (~1.5 Mbps per session)

### Transition Behavior

When new prompts are applied:
- ✅ Lyria **gradually transitions** (not abrupt cuts)
- ✅ Audio stream continues uninterrupted
- ✅ Transition takes ~5-10 seconds to complete
- ✅ Musical and smooth (not jarring)

## Configuration

### Environment Variables

**Required:**
- `GEMINI_API_KEY` - Your Google AI API key (for Gemini + Lyria)

**Optional:**
- `GEMINI_MODEL` - Model to use (default: `gemini-2.0-flash`)
- `AUDIO_DURATION` - Test client collection time (default: `45` seconds)
- `SEGMENT_LENGTH` - Recorder segment length (default: `60` seconds)
- `VIDEO_ID` - Video to analyze (default: ISS livestream)
- `VIDEO_SOURCE` - Source type: `stream` or `video` (default: `stream`)

### Backend Configuration

Edit `main.py` to adjust:
- **Frame interval:** Line ~429: `interval = 15.0` (seconds between captures)
- **BPM:** Line ~327: `bpm=80` (music tempo)
- **Temperature:** Line ~327: `temperature=0.7` (creativity level)
- **Buffer size:** Line ~256: `maxsize=256` (audio queue size)

## Project Structure

```
server/
├── main.py                      # FastAPI WebSocket server
├── gemini.py                    # Gemini + Lyria integration
├── utils.py                     # Video frame capture utilities
├── requirements.txt             # Python dependencies
│
├── test_socket.py               # Test client (45s with transitions)
├── continuous_test_client.py    # Infinite playback client
├── continuous_recorder.py       # Infinite recording client
│
├── audio/                       # Generated audio files
│   └── music_*.wav
├── snapshots/                   # Captured video frames
│   └── sessionid_timestamp.jpg
└── uploads/                     # Uploaded video files
```

## Documentation

- **`../QUICKSTART.md`** - 5-minute setup guide
- **`../SYSTEM_ARCHITECTURE.md`** - Complete technical overview
- **`../CONTINUOUS_STREAMING_GUIDE.md`** - Frontend integration guide
- **`../CONTINUOUS_MUSIC_GUIDE.md`** - Continuous recording documentation
- **`../TESTING_GUIDE.md`** - Testing and verification guide

## Troubleshooting

### No audio chunks received
**Solution:** Check `GEMINI_API_KEY` is set and valid

### Audio is static/noise
**Solution:** This is fixed! Should now be real music matching video content

### Music doesn't match video
**Solution:** This is fixed! Initial prompt now applied before play()

### No prompt transitions
**Solution:** Run test for at least 30 seconds to see transitions

### Connection closes early
**Solution:** Ensure backend is running: `python main.py`

### ffmpeg not found
**Solution:** 
```powershell
choco install ffmpeg
# or download from https://ffmpeg.org/download.html
```

## Performance

**Typical Metrics:**
- Initial latency: ~15-17 seconds (frame capture + Gemini + Lyria warm-up)
- Subsequent prompts: Applied every 15 seconds
- Audio chunks: ~2 seconds per chunk, continuous stream
- Bandwidth: ~192 KB/s per session (~1.5 Mbps)
- Memory: ~50-100 MB per session

## Technical Notes

### Lyria RealTime Protocol

1. Connect to WebSocket with `?key=API_KEY`
2. Send setup: `{"setup": {"model": "models/lyria-realtime-exp"}}`
3. Send prompt: `{"client_content": {"weightedPrompts": [...]}}`
4. Send config: `{"music_generation_config": {bpm, temperature}}`
5. Send control: `{"playback_control": "play"}` ← SCALAR, not object!
6. Receive: Binary frames with JSON containing base64 audio chunks

### Gemini Analysis

- Optimized prompt (~700 chars) to avoid token limits
- Analyzes video frames for mood, atmosphere, energy
- Generates detailed music descriptions
- Applied to Lyria for context-aware music generation

### Frame Capture

- Uses `yt-dlp` for YouTube stream/VOD access
- Uses `ffmpeg` for frame extraction
- Captures JPEG frames at specified offsets
- Supports livestreams, VODs, and uploaded videos

## License

This project is for educational and experimental purposes. Lyria API is in beta and subject to Google's terms of service.

## Getting Help

- Check documentation in parent directory
- Review logs for error messages
- Test with `test_socket.py` first
- Verify API key and ffmpeg are properly configured

---

**Ready to generate music?** Just run:
```powershell
$env:GEMINI_API_KEY = "your-key"
python main.py
# In another terminal:
python test_socket.py
```

🎵 Enjoy your continuous AI-generated music! 🎵
