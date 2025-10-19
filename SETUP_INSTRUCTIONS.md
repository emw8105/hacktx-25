# Setup Instructions for Teammates

## Issues Fixed

The following issues have been resolved to make the repository portable across different machines:

### 1. Hardcoded Path Issue
- **Problem**: `next.config.ts` had a hardcoded absolute path (`/Users/adarshgoura/hacktx-25-1`)
- **Solution**: Removed the hardcoded `turbopack.root` configuration

### 2. Turbopack Flags
- **Problem**: Package.json scripts used `--turbopack` flags which can cause compatibility issues
- **Solution**: Removed turbopack flags from dev and build scripts

## Setup Instructions for New Teammates

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd hacktx-25-1
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

4. **Start the backend server** (in a separate terminal)
   ```bash
   cd server
   pip install -r requirements.txt
   python main.py
   ```

### Common Issues and Solutions

#### Issue: "Multiple lockfiles detected"
- **Solution**: This has been fixed by removing the hardcoded turbopack root path

#### Issue: "Turbopack compilation errors"
- **Solution**: The turbopack flags have been removed from package.json scripts

#### Issue: "Port 3000 already in use"
- **Solution**: 
  ```bash
  # Find process using port 3000
  lsof -i :3000
  
  # Kill the process
  kill -9 <PID>
  ```

#### Issue: "Module not found" errors
- **Solution**: 
  ```bash
  # Clear node_modules and reinstall
  rm -rf node_modules package-lock.json
  npm install
  ```

### Development Workflow

1. **Frontend**: Runs on `http://localhost:3000`
2. **Backend**: Runs on `http://localhost:8000`
3. **WebSocket**: Available at `ws://localhost:8000/ws/session/{session_id}`

### File Structure
```
hacktx-25-1/
├── app/                 # Next.js app directory
├── components/          # React components
├── lib/                # Utility functions
├── server/             # FastAPI backend
├── public/             # Static assets
└── package.json        # Dependencies
```

### Environment Variables
No environment variables are required for basic setup.

### Troubleshooting

If you encounter any issues:

1. **Clear all caches**:
   ```bash
   rm -rf .next node_modules package-lock.json
   npm install
   ```

2. **Check Node.js version**:
   ```bash
   node --version  # Should be 18+
   ```

3. **Verify all dependencies are installed**:
   ```bash
   npm list --depth=0
   ```

4. **Check for port conflicts**:
   ```bash
   lsof -i :3000  # Frontend
   lsof -i :8000  # Backend
   ```

The repository should now work seamlessly across different machines and operating systems.
