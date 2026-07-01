const onvifService = require('../services/onvifService');
const fs = require('fs');
const path = require('path');

// Helper to get default PTZ speed from settings
function getDefaultSpeed() {
  try {
    const settingsPath = path.join(__dirname, '..', 'config', 'settings.json');
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      return data.ptzSpeed;
    }
  } catch (e) {}
  return 0.5;
}

async function moveUp(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'up', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function moveDown(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'down', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function moveLeft(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'left', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function moveRight(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'right', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function zoomIn(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'zoomin', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function zoomOut(req, res, next) {
  const { cameraId, speed } = req.body;
  try {
    const activeSpeed = speed !== undefined ? speed : getDefaultSpeed();
    const result = await onvifService.movePTZ(cameraId, 'zoomout', activeSpeed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function stopMove(req, res, next) {
  const { cameraId } = req.body;
  try {
    const result = await onvifService.movePTZ(cameraId, 'stop');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function goHome(req, res, next) {
  const { cameraId } = req.body;
  try {
    const result = await onvifService.goHome(cameraId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * Handle presets saving and recalling
 * req.body.action: 'save' | 'recall'
 */
async function handlePreset(req, res, next) {
  const { cameraId, action, presetToken, presetName } = req.body;
  
  try {
    if (action === 'save') {
      if (!presetName) {
        res.status(400);
        throw new Error('Preset name is required to save');
      }
      const result = await onvifService.savePreset(cameraId, presetName, presetToken);
      res.json(result);
    } else if (action === 'recall') {
      if (!presetToken) {
        res.status(400);
        throw new Error('Preset token is required to recall');
      }
      const result = await onvifService.recallPreset(cameraId, presetToken);
      res.json(result);
    } else {
      res.status(400);
      throw new Error('Invalid preset action. Must be "save" or "recall"');
    }
  } catch (err) {
    next(err);
  }
}

module.exports = {
  moveUp,
  moveDown,
  moveLeft,
  moveRight,
  zoomIn,
  zoomOut,
  stopMove,
  goHome,
  handlePreset
};
