const http = require('http');
const express = require('express');
const cors = require('cors');
const path = require('path');
const WebSocket = require('ws');
require('dotenv').config();

const { addLog } = require('./services/logService');
const apiRouter = require('./routes/api');
const errorHandler = require('./middleware/errorMiddleware');
const streamService = require('./services/streamService');

const app = express();
const server = http.createServer(app);

// Enable CORS
app.use(cors({
  origin: '*', // Allow all origins for local CCTV configuration
  credentials: true
}));

// Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log request events
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/logs') && !req.path.includes('/stream') && !req.path.includes('/health')) {
    addLog('info', 'system', `${req.method} request received at ${req.path}`);
  }
  next();
});

// Serve HLS streams statically
app.use('/hls', express.static(path.join(__dirname, 'public', 'hls')));

// Direct MJPEG Route (requires long-lived connection)
app.get('/api/stream/mjpeg/:id', (req, res) => {
  const { id } = req.params;
  streamService.handleMjpegStream(id, res);
});

// API Routes mounting
app.use('/api', apiRouter);

// Error Middleware (always place last)
app.use(errorHandler);

// WebSocket Setup for JSMpeg Stream Relay
const wss = new WebSocket.Server({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  try {
    const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const pathname = requestUrl.pathname;
    
    // Check if matching /api/stream/jsmpeg/:cameraId
    const match = pathname.match(/^\/api\/stream\/jsmpeg\/([^\/]+)$/);
    
    if (match) {
      const cameraId = match[1];
      wss.handleUpgrade(request, socket, head, (ws) => {
        streamService.handleJsmpegConnection(ws, cameraId);
      });
    } else {
      socket.destroy();
    }
  } catch (err) {
    console.error('WebSocket upgrade failed:', err);
    socket.destroy();
  }
});

// Listen
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  addLog('info', 'system', `CCTV Backend Server running on port ${PORT}`);
  console.log(`=========================================`);
  console.log(` CCTV PTZ CONTROLLER BACKEND STARTING`);
  console.log(` Port: ${PORT}`);
  console.log(` Env:  ${process.env.NODE_ENV || 'development'}`);
  console.log(`=========================================`);
});
