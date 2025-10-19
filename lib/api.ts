const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface Video {
  id: string;
  name: string;
  source: string;
  type?: string;
}

export interface UploadResponse {
  id: string;
  filename: string;
  name: string;
  bytes: number;
}

export interface AddVideoRequest {
  name: string;
  url: string;
}

// Fetch all available videos
export async function fetchVideos(): Promise<Video[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/videos`);
    if (!response.ok) {
      throw new Error('Failed to fetch videos');
    }
    return response.json();
  } catch (error) {
    console.error('Failed to fetch videos:', error);
    // Return empty array if backend is not available
    return [];
  }
}

// Upload a video file
export async function uploadVideo(file: File, name: string): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('name', name);

  const response = await fetch(`${API_BASE_URL}/upload/file`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Failed to upload video');
  }
  return response.json();
}

// Add a custom YouTube video
export async function addCustomVideo(request: AddVideoRequest): Promise<Video> {
  const response = await fetch(`${API_BASE_URL}/videos/custom`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error('Failed to add custom video');
  }
  return response.json();
}

// Get video snapshot
export async function getVideoSnapshot(videoId: string): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/snapshot/videos/${videoId}`);
  if (!response.ok) {
    throw new Error('Failed to get video snapshot');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

// Get upload snapshot
export async function getUploadSnapshot(uploadId: string): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/snapshot/upload/${uploadId}`);
  if (!response.ok) {
    throw new Error('Failed to get upload snapshot');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

// WebSocket connection for real-time streaming
export function createWebSocketConnection(sessionId: string, onMessage: (data: any) => void) {
  const wsUrl = `${API_BASE_URL.replace('http', 'ws')}/ws/session/${sessionId}`;
  console.log('Connecting to WebSocket:', wsUrl);
  const ws = new WebSocket(wsUrl);
  
  ws.onopen = () => {
    console.log('WebSocket connected');
  };
  
  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  };
  
  ws.onclose = (event) => {
    console.log('WebSocket disconnected:', event.code, event.reason);
  };
  
  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
  };
  
  return ws;
}

// Wait for WebSocket to be ready
export function waitForWebSocketReady(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    
    const timeout = setTimeout(() => {
      reject(new Error('WebSocket connection timeout'));
    }, 5000);
    
    ws.onopen = () => {
      clearTimeout(timeout);
      resolve();
    };
    
    ws.onerror = (error) => {
      clearTimeout(timeout);
      reject(error);
    };
  });
}

// Start a streaming session
export function startStreamingSession(
  ws: WebSocket, 
  source: 'stream' | 'video' | 'upload', 
  id: string, 
  prompt: string = ''
) {
  ws.send(JSON.stringify({
    type: 'start',
    source,
    id,
    prompt
  }));
}
