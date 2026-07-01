# PTZ CCTV Control System

A high-performance, full-stack web application designed for real-time security monitoring, discovery, and Pan-Tilt-Zoom (PTZ) control of ONVIF-compliant IP cameras (specifically tested with **SATATYA PTZ5040P**).

---

## System Architecture Diagram

```mermaid
graph TD
    subgraph Frontend [React 19 Dashboard]
        UI[Interactive UI & D-Pad] --> KeyHook[usePTZKeyboard Hook]
        UI --> Player[CameraStream Component]
        Player -->|JSMpeg WS / HLS / MJPEG| StreamAPI[Backend Streams]
        UI --> ApiClient[Axios Client]
    end

    subgraph Backend [Node.js Express Server]
        ApiClient -->|REST API /api/*| Express[Express Server]
        Express --> Config[Settings Manager]
        Express --> Logs[Log Service]
        Express --> ONVIF[ONVIF Service]
        Express --> Stream[Stream Manager]

        ONVIF -->|WS-Discovery Probe| LAN[Local LAN Subnets]
        ONVIF -->|SOAP Commands| Camera[Physical SATATYA Camera]
        
        Stream -->|RTSP Pull| Camera
        Stream -->|FFmpeg Transcode| MJPEG[MJPEG / HLS / JSMpeg streams]
        Stream -.->|If Camera Offline| VirtualCam[Virtual PTZ Simulator]
    end
```

---

## Key Features

- 🔍 **ONVIF Auto-Discovery:** WS-Discovery probing detects and configures network cameras automatically without requiring manual IP address inputs.
- 🎮 **Tactile D-Pad & Keyboard Controls:** Implements arrow keys, `W`/`S`/`A`/`D` navigation, and zoom controls. Ref-locked keydown guards prevent backend command queue floods.
- ⚡ **Multi-Protocol Stream Player:** Built-in player components for WebRTC, WebSocket (JSMpeg), MJPEG, and HLS.
- 🤖 **Interactive Virtual PTZ:** If no physical camera is connected, the portal boots a high-fidelity virtual camera lobby simulation with full pan, tilt, zoom, and preset capabilities.
- 🔒 **Zero-Exposure Credentials:** Camera passwords and keys are kept entirely on the backend, only passing masked variables to the frontend.

---

## Installation Guide

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- **FFmpeg (Optional but Recommended):** Required for real-time RTSP transcoding to JSMpeg, MJPEG, and HLS. If not installed, the server automatically operates in Virtual Simulation fallback mode.
  - **Windows (Chocolatey):** `choco install ffmpeg`
  - **macOS (Homebrew):** `brew install ffmpeg`
  - **Linux (Apt):** `sudo apt install ffmpeg`

### 1. Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Set environment parameters in the `backend/.env` file:
   ```env
   PORT=5000
   CAMERA_USERNAME=admin
   CAMERA_PASSWORD=admin
   DEFAULT_PTZ_SPEED=0.5
   DEFAULT_STREAM_TYPE=mjpeg
   AUTO_CONNECT=true
   DISCOVERY_TIMEOUT=3000
   ```
4. Start the server:
   ```bash
   npm start
   ```

The backend server will run at `http://localhost:5000`.

### 2. Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Boot the Vite development server:
   ```bash
   npm run dev
   ```

Open `http://localhost:5173` in your browser.

---

## API Documentation

### Camera Operations

- **`GET /api/cameras`**
  - Scans local network segments for ONVIF-compliant devices. Returns camera IDs, manufacturers, capability matrices, and ONLINE/OFFLINE flags.
- **`GET /api/camera/:id`**
  - Retrieves profile details and stored preset configurations for a single camera.
- **`GET /api/camera/:id/stream`**
  - Retrieves current stream configuration (playback type and URL) according to backend protocol overrides.

### PTZ Coordinates & Movement

- **`POST /api/ptz/up` | `down` | `left` | `right` | `zoomin` | `zoomout`**
  - Initiates continuous movement on the selected camera.
  - Body: `{ "cameraId": "virtual-camera", "speed": 0.5 }`
- **`POST /api/ptz/stop`**
  - Halts all ongoing PTZ axes movements.
  - Body: `{ "cameraId": "virtual-camera" }`
- **`POST /api/ptz/home`**
  - Drives the camera back to its home configuration coordinates.
  - Body: `{ "cameraId": "virtual-camera" }`
- **`POST /api/ptz/preset`**
  - Recalls or saves a coordinate snapshot to the camera's memory slots.
  - Body: `{ "cameraId": "virtual-camera", "action": "save", "presetToken": "1", "presetName": "Entrance Gate" }`
  - Body: `{ "cameraId": "virtual-camera", "action": "recall", "presetToken": "1" }`

### Portal Configuration & Audits

- **`GET /api/settings`**
  - Returns credentials and stream parameters (passwords are masked).
- **`POST /api/settings`**
  - Overwrites connection configurations on the server.
- **`GET /api/logs`**
  - Dumps system logs, PTZ command payloads, and network probe reports.

---

## Troubleshooting Guide

### 1. WS-Discovery scans show no cameras
- **Check subnets:** WS-Discovery relies on UDP multicast probing (port 3702). The computer running the backend must be on the exact same subnet/LAN segment as the camera.
- **Direct connection:** If the camera is connected via a direct Ethernet cable to your laptop, configure a static IP on your Ethernet adapter matching the camera's IP range (e.g. `192.168.1.X`) and verify you can ping the camera.
- **Demo fallback:** The application will automatically append a fully functional **Virtual/Mock PTZ Camera** in the Dashboard, enabling complete verification of keyboard binds, speeds, and presets.

### 2. Stream fails to load (infinite spinner)
- **FFmpeg missing:** If you choose HLS or JSMpeg but don't have FFmpeg installed, the stream will fail. Check backend start logs to see if FFmpeg was found. Change your stream protocol to **MJPEG** or install FFmpeg.
- **Credentials mismatch:** Verify camera credentials on the Settings page.

### 3. PTZ commands are lagging
- **Hold Command Flood:** The frontend incorporates keys/clicks protection to ensure commands are not sent multiple times while holding keys down. If commands lag, verify that your browser is not bottlenecked by network congestion.
