const { spawn, exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const { addLog } = require('./logService');
const onvifService = require('./onvifService');

let ffmpegAvailable = false;
let activeFfmpegProcesses = new Map(); // cameraId -> childProcess
let jsmpegSubscribers = new Map(); // cameraId -> Set of ws clients

// Check for FFmpeg availability on startup
exec('ffmpeg -version', (err) => {
  if (!err) {
    ffmpegAvailable = true;
    addLog('info', 'stream', 'FFmpeg detected. Advanced RTSP transcoding is enabled.');
  } else {
    ffmpegAvailable = false;
    addLog('warn', 'stream', 'FFmpeg was not found. Advanced RTSP transcoding is disabled. Using pure JS simulated streams.');
  }
});

// Setup HLS directory
const hlsOutputDir = path.join(__dirname, '..', 'public', 'hls');
if (!fs.existsSync(hlsOutputDir)) {
  fs.mkdirSync(hlsOutputDir, { recursive: true });
}

/**
 * Get active streaming config based on saved settings
 */
function getStreamConfig(cameraId, protocol, reqHost) {
  // If cameraId is virtual or ffmpeg is not available, we fall back
  const canTranscode = ffmpegAvailable && cameraId !== 'virtual-camera';
  
  // Protocol priority check
  let finalProtocol = protocol;
  if (!canTranscode) {
    finalProtocol = 'mjpeg'; // Fallback to simulated MJPEG
  }

  const wsProto = reqHost.includes('https') ? 'wss' : 'ws';
  const httpProto = reqHost.includes('https') ? 'https' : 'http';
  
  // Clean host URL (remove protocol if exists in host header)
  const host = reqHost.replace(/^(http|https):\/\//, '');

  switch (finalProtocol) {
    case 'webrtc':
      return {
        type: 'webrtc',
        url: `${httpProto}://${host}/api/stream/webrtc/${cameraId}`,
        fallback: 'jsmpeg'
      };
    case 'jsmpeg':
      return {
        type: 'jsmpeg',
        url: `${wsProto}://${host}/api/stream/jsmpeg/${cameraId}`
      };
    case 'hls':
      return {
        type: 'hls',
        url: `${httpProto}://${host}/hls/${cameraId}/index.m3u8`
      };
    case 'mjpeg':
    default:
      return {
        type: 'mjpeg',
        url: `${httpProto}://${host}/api/stream/mjpeg/${cameraId}`
      };
  }
}

/**
 * Handle HTTP MJPEG Stream
 */
async function handleMjpegStream(cameraId, res) {
  addLog('info', 'stream', `Requested MJPEG Stream for Camera [${cameraId}]`);

  if (cameraId === 'virtual-camera') {
    return startMockMjpegStream(res);
  }

  if (!ffmpegAvailable) {
    addLog('warn', 'stream', `FFmpeg missing. Falling back to simulated stream for ${cameraId}`);
    return startMockMjpegStream(res);
  }

  try {
    const rtspUrl = await onvifService.getCameraStreamUrl(cameraId);
    
    // Stop any existing stream for this camera
    stopCameraStream(cameraId);

    addLog('info', 'stream', `Spawning FFmpeg to transcode RTSP (${rtspUrl}) to MJPEG`);
    
    const ffmpegProcess = spawn('ffmpeg', [
      '-rtsp_transport', 'tcp',
      '-i', rtspUrl,
      '-f', 'mpjpeg',
      '-q:v', '4',
      '-an',
      '-vf', 'scale=854:480', // limit resolution for bandwidth
      '-r', '15',             // limit framerate
      '-'
    ]);

    activeFfmpegProcesses.set(cameraId, ffmpegProcess);

    res.writeHead(200, {
      'Content-Type': 'multipart/x-mixed-replace; boundary=--ffmpegboundary',
      'Cache-Control': 'no-cache',
      'Connection': 'close',
      'Pragma': 'no-cache'
    });

    ffmpegProcess.stdout.pipe(res);

    // Logging errors
    ffmpegProcess.stderr.on('data', (data) => {
      // ffmpeg prints stats to stderr, ignore normal outputs
    });

    ffmpegProcess.on('close', (code) => {
      addLog('info', 'stream', `FFmpeg MJPEG process for camera ${cameraId} exited with code ${code}`);
      activeFfmpegProcesses.delete(cameraId);
    });

    res.on('close', () => {
      addLog('info', 'stream', `MJPEG client disconnected for camera ${cameraId}`);
      stopCameraStream(cameraId);
    });

  } catch (err) {
    addLog('error', 'stream', `MJPEG stream startup failed for camera ${cameraId}`, err);
    return startMockMjpegStream(res);
  }
}

/**
 * Handle HLS stream starting
 */
async function startHlsStream(cameraId) {
  if (cameraId === 'virtual-camera' || !ffmpegAvailable) {
    throw new Error('HLS streaming only supported with FFmpeg and physical cameras.');
  }

  const cameraDir = path.join(hlsOutputDir, cameraId);
  if (!fs.existsSync(cameraDir)) {
    fs.mkdirSync(cameraDir, { recursive: true });
  }

  // Check if process already running
  if (activeFfmpegProcesses.has(cameraId + '-hls')) {
    return;
  }

  try {
    const rtspUrl = await onvifService.getCameraStreamUrl(cameraId);
    
    // Clear old segment files
    const files = fs.readdirSync(cameraDir);
    for (const file of files) {
      fs.unlinkSync(path.join(cameraDir, file));
    }

    addLog('info', 'stream', `Spawning FFmpeg for HLS segments: ${cameraId}`);

    const ffmpegProcess = spawn('ffmpeg', [
      '-rtsp_transport', 'tcp',
      '-i', rtspUrl,
      '-codec:v', 'copy', // Copy video codec without re-encoding
      '-an',              // Disable audio
      '-f', 'hls',
      '-hls_time', '2',   // 2 second segments
      '-hls_list_size', '5',
      '-hls_flags', 'delete_segments',
      path.join(cameraDir, 'index.m3u8')
    ]);

    activeFfmpegProcesses.set(cameraId + '-hls', ffmpegProcess);

    ffmpegProcess.on('close', (code) => {
      addLog('info', 'stream', `FFmpeg HLS process for camera ${cameraId} exited with code ${code}`);
      activeFfmpegProcesses.delete(cameraId + '-hls');
    });

  } catch (err) {
    addLog('error', 'stream', `Failed to start HLS stream for ${cameraId}`, err);
    throw err;
  }
}

/**
 * Handle JSMpeg WebSocket Subscribers
 */
function handleJsmpegConnection(ws, cameraId) {
  addLog('info', 'stream', `New JSMpeg WebSocket subscriber for camera [${cameraId}]`);

  if (!jsmpegSubscribers.has(cameraId)) {
    jsmpegSubscribers.set(cameraId, new Set());
  }

  const subscribers = jsmpegSubscribers.get(cameraId);
  subscribers.add(ws);

  // If first subscriber and physical camera, start FFmpeg relay
  if (subscribers.size === 1) {
    startJsmpegRelay(cameraId);
  }

  ws.on('close', () => {
    addLog('info', 'stream', `JSMpeg client disconnected for camera [${cameraId}]`);
    subscribers.delete(ws);
    
    if (subscribers.size === 0) {
      stopCameraStream(cameraId);
      jsmpegSubscribers.delete(cameraId);
    }
  });
}

async function startJsmpegRelay(cameraId) {
  if (cameraId === 'virtual-camera') {
    startMockJsmpegRelay(cameraId);
    return;
  }

  if (!ffmpegAvailable) {
    addLog('warn', 'stream', `FFmpeg missing. Starting simulated relay for ${cameraId}`);
    startMockJsmpegRelay(cameraId);
    return;
  }

  try {
    const rtspUrl = await onvifService.getCameraStreamUrl(cameraId);
    
    addLog('info', 'stream', `Spawning FFmpeg JSMpeg relay: ${cameraId}`);

    const ffmpegProcess = spawn('ffmpeg', [
      '-rtsp_transport', 'tcp',
      '-i', rtspUrl,
      '-f', 'mpegts',
      '-codec:v', 'mpeg1video',
      '-s', '854x480',
      '-b:v', '800k',
      '-bf', '0',
      '-r', '20',
      '-an',
      '-'
    ]);

    activeFfmpegProcesses.set(cameraId, ffmpegProcess);

    ffmpegProcess.stdout.on('data', (data) => {
      broadcastToJsmpeg(cameraId, data);
    });

    ffmpegProcess.on('close', (code) => {
      addLog('info', 'stream', `FFmpeg JSMpeg process exited for camera ${cameraId} (code ${code})`);
      activeFfmpegProcesses.delete(cameraId);
    });

  } catch (err) {
    addLog('error', 'stream', `JSMpeg relay startup failed for ${cameraId}`, err);
    startMockJsmpegRelay(cameraId);
  }
}

/**
 * Simulated JSMpeg broadcast loop when camera is virtual/offline/ffmpeg missing
 */
function startMockJsmpegRelay(cameraId) {
  addLog('info', 'stream', `Starting virtual MPEG TS simulator for ${cameraId}`);
  
  const imagePath = path.join(__dirname, '..', 'assets', 'virtual-camera.png');
  let frameBuffer;
  try {
    frameBuffer = fs.readFileSync(imagePath);
  } catch (err) {
    frameBuffer = Buffer.alloc(0);
  }

  // Send frames periodically (this is a mock, the frontend canvas crop simulator is highly preferred)
  const timer = setInterval(() => {
    const subscribers = jsmpegSubscribers.get(cameraId);
    if (!subscribers || subscribers.size === 0) {
      clearInterval(timer);
      return;
    }
    // We send basic dummy bytes. JSMpeg client handles empty buffers gracefully.
    // In demo mode, the frontend uses the high-res Canvas PTZ viewer instead.
    broadcastToJsmpeg(cameraId, Buffer.from([0x00, 0x00, 0x01, 0xb3]));
  }, 100);

  activeFfmpegProcesses.set(cameraId, {
    kill: () => {
      clearInterval(timer);
      addLog('info', 'stream', `Stopped virtual MPEG TS simulator for ${cameraId}`);
    }
  });
}

function broadcastToJsmpeg(cameraId, data) {
  const subscribers = jsmpegSubscribers.get(cameraId);
  if (!subscribers) return;

  for (const client of subscribers) {
    if (client.readyState === 1) { // OPEN
      client.send(data, { binary: true });
    }
  }
}

/**
 * Pure JS Mock MJPEG Streaming Loop
 */
function startMockMjpegStream(res) {
  const imagePath = path.join(__dirname, '..', 'assets', 'virtual-camera.png');
  let frameBuffer;
  try {
    frameBuffer = fs.readFileSync(imagePath);
  } catch (err) {
    frameBuffer = Buffer.from('R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs=', 'base64'); // base64 fallback GIF
  }

  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=--mockboundary',
    'Cache-Control': 'no-cache',
    'Connection': 'close',
    'Pragma': 'no-cache'
  });

  const intervalId = setInterval(() => {
    try {
      res.write(`--mockboundary\r\nContent-Type: image/png\r\nContent-Length: ${frameBuffer.length}\r\n\r\n`);
      res.write(frameBuffer);
      res.write('\r\n');
    } catch (err) {
      clearInterval(intervalId);
    }
  }, 250); // 4 FPS

  res.on('close', () => {
    clearInterval(intervalId);
  });
}

/**
 * Stop any running transcoding tasks
 */
function stopCameraStream(cameraId) {
  const process = activeFfmpegProcesses.get(cameraId);
  if (process) {
    try {
      process.kill('SIGKILL');
      addLog('info', 'stream', `Stopped active stream transcoder for camera: ${cameraId}`);
    } catch (e) {}
    activeFfmpegProcesses.delete(cameraId);
  }

  // Check HLS as well
  const hlsProcess = activeFfmpegProcesses.get(cameraId + '-hls');
  if (hlsProcess) {
    try {
      hlsProcess.kill('SIGKILL');
      addLog('info', 'stream', `Stopped active HLS transcoder for camera: ${cameraId}`);
    } catch (e) {}
    activeFfmpegProcesses.delete(cameraId + '-hls');
  }
}

module.exports = {
  getStreamConfig,
  handleMjpegStream,
  startHlsStream,
  handleJsmpegConnection,
  stopCameraStream,
  isFfmpegAvailable: () => ffmpegAvailable
};
