const onvifService = require('../services/onvifService');
const streamService = require('../services/streamService');
const logService = require('../services/logService');
const fs = require('fs');
const path = require('path');

/**
 * Scan the network and return all discovered ONVIF cameras
 */
async function getCameras(req, res, next) {
  try {
    const list = await onvifService.discoverCameras();
    res.json(list);
  } catch (err) {
    next(err);
  }
}

/**
 * Get detailed metadata of a specific camera
 */
async function getCameraById(req, res, next) {
  const { id } = req.params;
  try {
    const cameras = await onvifService.discoverCameras();
    const camera = cameras.find(c => c.id === id);
    if (!camera) {
      res.status(404);
      throw new Error(`Camera with ID ${id} not found`);
    }
    
    // Fetch presets as part of details
    const presets = await onvifService.getPresets(id);
    camera.presets = presets;

    res.json(camera);
  } catch (err) {
    next(err);
  }
}

/**
 * Get the stream configuration for the client player
 */
async function getStreamConfig(req, res, next) {
  const { id } = req.params;
  
  // Read protocol preference from query parameter or default to stored setting
  const requestedProtocol = req.query.protocol;
  
  try {
    // Determine the host
    const host = req.get('host');
    
    // Read saved stream type from config as fallback
    let defaultProto = 'mjpeg';
    try {
      const settingsPath = path.join(__dirname, '..', 'config', 'settings.json');
      if (fs.existsSync(settingsPath)) {
        const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        defaultProto = data.streamType;
      }
    } catch (e) {}

    const protocol = requestedProtocol || defaultProto;
    const config = streamService.getStreamConfig(id, protocol, host);
    
    // If protocol is HLS, make sure the transcoding service boots up
    if (config.type === 'hls') {
      await streamService.startHlsStream(id);
    }

    res.json(config);
  } catch (err) {
    next(err);
  }
}

/**
 * Endpoint for WebRTC signaling (SDP offer/answer)
 */
async function handleWebRtcSignaling(req, res, next) {
  const { id } = req.params;
  const { offer } = req.body;
  
  logService.addLog('info', 'stream', `Received WebRTC offer for camera: ${id}`);
  
  try {
    if (id === 'virtual-camera') {
      // Return a simulated/mock SDP answer to satisfy signaling loop
      const mockAnswer = {
        type: 'answer',
        sdp: offer.sdp // echo back sdp for mock loopback
      };
      res.json({ answer: mockAnswer });
    } else {
      // In a production environment with go2rtc, we would proxy to its signaling HTTP API.
      // Since go2rtc is an external binary, we provide a loopback or proxy if go2rtc is configured, 
      // or return standard error that triggers frontend fallback to WebSockets/JSMpeg.
      res.status(501).json({ error: 'WebRTC transcoding not supported without go2rtc media server. Falling back.' });
    }
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCameras,
  getCameraById,
  getStreamConfig,
  handleWebRtcSignaling
};
