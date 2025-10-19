# Frontend Setup Guide

This frontend is now fully integrated with your FastAPI backend endpoints. Here's what has been implemented:

## ✅ Completed Features

### 1. **Home Page (`/`)**
- Fetches videos from `/videos` endpoint
- Displays real video data from your backend
- Supports adding custom YouTube videos via `/videos/custom` endpoint
- Shows loading states and error handling

### 2. **Upload Page (`/upload`)**
- Full file upload functionality using `/upload/file` endpoint
- Drag & drop support
- Progress indicators
- Redirects to stream page after successful upload

### 3. **Stream Page (`/stream/[id]`)**
- **YouTube Video Integration**: Embeds actual YouTube videos for live playback
- Real-time WebSocket connection to `/ws/session/{session_id}`
- Displays video snapshots from `/snapshot/videos/{video_id}` or `/snapshot/upload/{upload_id}` (fallback)
- Shows AI-generated prompts from Gemini analysis
- Interactive music modification controls
- **Video Controls**: Play/pause and mute controls for YouTube videos

## 🔧 API Integration

### Backend Endpoints Used:
- `GET /videos` - Fetch available videos
- `POST /upload/file` - Upload video files
- `POST /videos/custom` - Add custom YouTube videos
- `GET /snapshot/videos/{id}` - Get video snapshots
- `GET /snapshot/upload/{id}` - Get upload snapshots
- `WebSocket /ws/session/{session_id}` - Real-time streaming

### API Configuration:
The frontend expects your backend to run on `http://localhost:8000`. To change this, update the `API_BASE_URL` in `/lib/api.ts`.

## 🚀 How to Run

1. **Start your FastAPI backend:**
   ```bash
   cd server
   python main.py
   ```

2. **Start the Next.js frontend:**
   ```bash
   npm run dev
   ```

3. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000

## 🎯 User Flow

1. **Browse Videos**: Home page shows all available streams/videos from your backend
2. **Add Custom Video**: Click "Create Custom Stream" to add YouTube URLs
3. **Upload Video**: Go to `/upload` to upload local video files
4. **Start Streaming**: Click any video to start real-time AI music generation
5. **Modify Music**: Use the query input to change music style in real-time

## 🔄 Real-time Features

- **WebSocket Connection**: Establishes real-time connection for live updates
- **Video Snapshots**: Displays current frame from video/stream
- **AI Analysis**: Shows Gemini-generated prompts for music generation
- **Interactive Controls**: Send custom prompts to modify music style

## 🎨 UI Features

- **Responsive Design**: Works on desktop and mobile
- **Loading States**: Shows progress indicators during operations
- **Error Handling**: Graceful error messages for failed operations
- **Real-time Updates**: Live status updates from WebSocket
- **Modern UI**: Beautiful space-themed interface with animations

The frontend is now fully functional and ready to work with your backend endpoints!
