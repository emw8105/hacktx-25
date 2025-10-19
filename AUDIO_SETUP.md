# Audio Setup Instructions

## Frontend Audio Integration

The streams page now includes real-time audio playback functionality that connects to the backend WebSocket server.

### Features Added

1. **Audio Controls**: Each stream card now has a play/pause button
2. **Real-time Audio**: Connects to backend WebSocket to receive AI-generated music
3. **Visual Feedback**: Shows connection status and playing state
4. **Audio Queue**: Handles continuous audio streaming with proper buffering

### How It Works

1. **User clicks play button** on any stream card
2. **Frontend connects** to WebSocket at `ws://localhost:8000/ws/session/{session_id}`
3. **Backend starts** video analysis and music generation
4. **Audio chunks** are streamed back to frontend in real-time
5. **Web Audio API** decodes and plays the audio continuously

### Technical Implementation

- **WebSocket Connection**: Real-time bidirectional communication
- **Web Audio API**: For audio decoding and playback
- **Audio Context**: Manages audio processing and output
- **Audio Queue**: Buffers incoming audio chunks for smooth playback
- **State Management**: Tracks playing status and connection state

### Backend Requirements

Make sure the backend server is running:

```bash
cd server
pip install -r requirements.txt
python main.py
```

The server should be accessible at `http://localhost:8000` and WebSocket at `ws://localhost:8000/ws/session/{session_id}`.

### Environment Variables

The backend needs these environment variables for full functionality:

```bash
GEMINI_API_KEY=your_gemini_api_key
GOOGLE_CLOUD_PROJECT=your_project_id
```

### Usage

1. **Start the backend server** (see Backend Requirements)
2. **Start the frontend**: `npm run dev`
3. **Navigate to streams page**: `/streams`
4. **Click the play button** on any stream card
5. **Listen to AI-generated music** that matches the video content

### Troubleshooting

- **No audio**: Check if backend is running on port 8000
- **Connection failed**: Verify WebSocket URL and backend status
- **Audio choppy**: Check network connection and backend performance
- **Browser compatibility**: Ensure Web Audio API is supported

### Browser Support

- **Chrome/Edge**: Full support
- **Firefox**: Full support
- **Safari**: Full support (may require user interaction first)
- **Mobile**: Limited support (Web Audio API restrictions)
