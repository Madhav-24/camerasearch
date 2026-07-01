const fs = require('fs');
const path = require('path');
const { addLog } = require('../services/logService');
const settingsPath = path.join(__dirname, '..', 'config', 'settings.json');

// Ensure config dir exists
const configDir = path.dirname(settingsPath);
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

// Write default settings if not exists
const defaultSettings = {
  username: 'admin',
  password: 'admin',
  streamType: 'mjpeg',
  ptzSpeed: 0.5,
  theme: 'dark',
  autoConnect: true
};

if (!fs.existsSync(settingsPath)) {
  fs.writeFileSync(settingsPath, JSON.stringify(defaultSettings, null, 2), 'utf8');
}

/**
 * Retrieve current configuration settings. Masks the camera password.
 */
function getSettings(req, res, next) {
  try {
    const rawData = fs.readFileSync(settingsPath, 'utf8');
    const settings = JSON.parse(rawData);
    
    // Mask the password for transit security
    const maskedSettings = { ...settings };
    if (maskedSettings.password) {
      maskedSettings.password = '••••••••';
    }
    
    res.json(maskedSettings);
  } catch (err) {
    addLog('error', 'settings', 'Failed to retrieve settings', err);
    next(err);
  }
}

/**
 * Save configuration settings. Checks for password mask.
 */
function saveSettings(req, res, next) {
  try {
    let currentSettings = {};
    if (fs.existsSync(settingsPath)) {
      currentSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    }

    const newSettings = req.body;
    
    // Overwrite fields
    const updated = {
      username: newSettings.username !== undefined ? newSettings.username : currentSettings.username || 'admin',
      password: (newSettings.password === '••••••••' || !newSettings.password) 
        ? (currentSettings.password || 'admin') 
        : newSettings.password,
      streamType: newSettings.streamType || currentSettings.streamType || 'mjpeg',
      ptzSpeed: newSettings.ptzSpeed !== undefined ? Number(newSettings.ptzSpeed) : (currentSettings.ptzSpeed || 0.5),
      theme: newSettings.theme || currentSettings.theme || 'dark',
      autoConnect: newSettings.autoConnect !== undefined ? !!newSettings.autoConnect : true
    };

    fs.writeFileSync(settingsPath, JSON.stringify(updated, null, 2), 'utf8');
    
    addLog('info', 'settings', 'Settings updated successfully');

    res.json({
      message: 'Settings updated successfully',
      settings: { ...updated, password: '••••••••' }
    });
  } catch (err) {
    addLog('error', 'settings', 'Failed to save settings', err);
    next(err);
  }
}

module.exports = {
  getSettings,
  saveSettings
};
