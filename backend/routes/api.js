const express = require('express');
const router = express.Router();

const cameraController = require('../controllers/cameraController');
const ptzController = require('../controllers/ptzController');
const settingsController = require('../controllers/settingsController');
const logController = require('../controllers/logController');
const streamService = require('../services/streamService');

// System status / health
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

router.get('/status', (req, res) => {
  res.json({
    online: true,
    ffmpegAvailable: streamService.isFfmpegAvailable(),
    time: new Date().toLocaleTimeString(),
    platform: process.platform
  });
});

// Camera Discovery & Metadata
router.get('/cameras', cameraController.getCameras);
router.get('/camera/:id', cameraController.getCameraById);
router.get('/camera/:id/stream', cameraController.getStreamConfig);
router.post('/stream/webrtc/:id', cameraController.handleWebRtcSignaling);

// PTZ controls
router.post('/ptz/up', ptzController.moveUp);
router.post('/ptz/down', ptzController.moveDown);
router.post('/ptz/left', ptzController.moveLeft);
router.post('/ptz/right', ptzController.moveRight);
router.post('/ptz/zoomin', ptzController.zoomIn);
router.post('/ptz/zoomout', ptzController.zoomOut);
router.post('/ptz/stop', ptzController.stopMove);
router.post('/ptz/home', ptzController.goHome);
router.post('/ptz/preset', ptzController.handlePreset);

// Settings Manager
router.get('/settings', settingsController.getSettings);
router.post('/settings', settingsController.saveSettings);

// Logs Manager
router.get('/logs', logController.getLogs);
router.post('/logs/clear', logController.clearLogs);

module.exports = router;
