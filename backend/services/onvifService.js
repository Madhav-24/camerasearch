const onvif = require('node-onvif');
const crypto = require('crypto');
const axios = require('axios');
const { addLog } = require('./logService');
const fs = require('fs');
const path = require('path');

// Active ONVIF camera connections
const activeDevices = new Map();

// Virtual Camera State
const virtualCameraState = {
  id: 'virtual-camera',
  name: 'Virtual SATATYA PTZ5040P',
  ip: '127.0.0.1',
  manufacturer: 'Virtual',
  model: 'PTZ5040P-Sim',
  firmware: 'V9.9.9',
  status: 'online',
  supportsPTZ: true,
  supportsAudio: false,
  supportsRecording: true,
  supportsSnapshot: true,
  
  // Coordinates
  pan: 0.0,
  tilt: 0.0,
  zoom: 1.0,
  speed: { x: 0, y: 0, z: 0 },
  
  // Preset list
  presets: [
    { token: '1', name: 'Home Entrance', pan: 0.2, tilt: 0.1, zoom: 1.0 },
    { token: '2', name: 'Parking Lot', pan: -0.5, tilt: -0.3, zoom: 2.0 },
    { token: '3', name: 'Backyard Gate', pan: 0.7, tilt: 0.5, zoom: 1.5 }
  ],
  lastUpdate: Date.now()
};

// Simulation Loop for Virtual Camera PTZ physics
setInterval(() => {
  const now = Date.now();
  const dt = (now - virtualCameraState.lastUpdate) / 1000.0;
  virtualCameraState.lastUpdate = now;

  if (virtualCameraState.speed.x !== 0 || virtualCameraState.speed.y !== 0 || virtualCameraState.speed.z !== 0) {
    // PTZ Speed coefficients
    const panRate = 0.5;  // units per sec
    const tiltRate = 0.5; // units per sec
    const zoomRate = 1.5; // units per sec

    virtualCameraState.pan += virtualCameraState.speed.x * panRate * dt;
    virtualCameraState.tilt += virtualCameraState.speed.y * tiltRate * dt;
    virtualCameraState.zoom += virtualCameraState.speed.z * zoomRate * dt;

    // Clamp coordinates
    virtualCameraState.pan = Math.max(-1.0, Math.min(1.0, virtualCameraState.pan));
    virtualCameraState.tilt = Math.max(-1.0, Math.min(1.0, virtualCameraState.tilt));
    virtualCameraState.zoom = Math.max(1.0, Math.min(8.0, virtualCameraState.zoom));
  }
}, 50);

// Helper: load backend settings
function getCredentials() {
  try {
    const settingsPath = path.join(__dirname, '..', 'config', 'settings.json');
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      return { username: data.username, password: data.password };
    }
  } catch (err) {
    console.error('Error reading settings for credentials:', err);
  }
  return { username: process.env.CAMERA_USERNAME || 'admin', password: process.env.CAMERA_PASSWORD || 'admin' };
}

// Generate WS-Security Headers for SOAP
function getWSSecurityXML(username, password) {
  if (!username) return '';
  const nonceBuffer = crypto.randomBytes(16);
  const nonceBase64 = nonceBuffer.toString('base64');
  const created = new Date().toISOString();

  const sha1 = crypto.createHash('sha1');
  sha1.update(Buffer.concat([
    nonceBuffer,
    Buffer.from(created),
    Buffer.from(password)
  ]));
  const digest = sha1.digest('base64');

  return `
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd" xmlns:wsu="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>${username}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">${digest}</wsse:Password>
        <wsse:Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">${nonceBase64}</wsse:Nonce>
        <wsu:Created>${created}</wsu:Created>
      </wsse:UsernameToken>
    </wsse:Security>
  `;
}

// Send custom ONVIF SOAP requests
async function sendSoapRequest(xaddr, bodyXml, action) {
  const { username, password } = getCredentials();
  const securityHeaders = getWSSecurityXML(username, password);

  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
    <soap:Envelope 
      xmlns:soap="http://www.w3.org/2003/05/soap-envelope" 
      xmlns:tds="http://www.onvif.org/ver10/device/wsdl" 
      xmlns:tt="http://www.onvif.org/ver10/schema"
      xmlns:tptz="http://www.onvif.org/ver20/ptz/wsdl">
      <soap:Header>
        ${securityHeaders}
      </soap:Header>
      <soap:Body>
        ${bodyXml}
      </soap:Body>
    </soap:Envelope>`;

  try {
    const response = await axios.post(xaddr, soapEnvelope, {
      headers: {
        'Content-Type': 'application/soap+xml; charset=utf-8; action="' + action + '"',
        'Connection': 'Close'
      },
      timeout: 5000
    });
    return response.data;
  } catch (err) {
    throw new Error(`SOAP Request failed: ${err.response ? err.response.data : err.message}`);
  }
}

/**
 * Perform ONVIF WS-Discovery probing.
 * Automatically adds the Virtual Camera simulation option.
 */
async function discoverCameras() {
  addLog('info', 'discovery', 'Starting ONVIF network scan...');
  
  try {
    // Probes for ONVIF devices.
    const devices = await onvif.startProbe();
    addLog('info', 'discovery', `WS-Discovery complete. Found ${devices.length} network cameras.`);

    const discoveredList = [];

    // Parse discovered cameras
    for (const dev of devices) {
      const xaddr = dev.xaddrs[0];
      const parsedUrl = new URL(xaddr);
      const ip = parsedUrl.hostname;
      const id = ip.replace(/\./g, '-');

      // Setup device object
      const { username, password } = getCredentials();
      const deviceInstance = new onvif.OnvifDevice({
        xaddr: xaddr,
        user: username,
        pass: password
      });

      let cameraInfo = {
        id,
        name: dev.name || 'SATATYA ONVIF Camera',
        ip,
        xaddr,
        manufacturer: 'SATATYA',
        model: 'PTZ5040P',
        firmware: 'V1.0',
        status: 'offline',
        supportsPTZ: false,
        supportsAudio: false,
        supportsRecording: false,
        supportsSnapshot: false
      };

      try {
        await deviceInstance.init();
        const info = deviceInstance.getInformation();
        
        // Cache this initialized device
        activeDevices.set(id, deviceInstance);
        
        cameraInfo.name = info.model ? `${info.manufacturer} ${info.model}` : cameraInfo.name;
        cameraInfo.manufacturer = info.manufacturer || cameraInfo.manufacturer;
        cameraInfo.model = info.model || cameraInfo.model;
        cameraInfo.firmware = info.firmwareVersion || cameraInfo.firmware;
        cameraInfo.status = 'online';
        
        // Capabilities check
        cameraInfo.supportsPTZ = !!deviceInstance.services.ptz;
        cameraInfo.supportsSnapshot = !!deviceInstance.services.media;
        cameraInfo.supportsAudio = true;
        cameraInfo.supportsRecording = true;

        addLog('info', 'discovery', `Discovered and connected to camera ${cameraInfo.name} at ${ip}`);
      } catch (initErr) {
        addLog('warn', 'discovery', `Camera found at ${ip} but initialization failed. Credentials might be missing.`, initErr);
        cameraInfo.status = 'offline';
      }
      discoveredList.push(cameraInfo);
    }

    // Always append Virtual camera for demo purposes
    discoveredList.push(getVirtualCameraMetadata());

    return discoveredList;
  } catch (error) {
    addLog('error', 'discovery', 'Network scan failed', error);
    // If WS-Discovery fails or runs on environment without UDP multicast, return virtual camera
    return [getVirtualCameraMetadata()];
  }
}

function getVirtualCameraMetadata() {
  return {
    id: virtualCameraState.id,
    name: virtualCameraState.name,
    ip: virtualCameraState.ip,
    manufacturer: virtualCameraState.manufacturer,
    model: virtualCameraState.model,
    firmware: virtualCameraState.firmware,
    status: virtualCameraState.status,
    supportsPTZ: virtualCameraState.supportsPTZ,
    supportsAudio: virtualCameraState.supportsAudio,
    supportsRecording: virtualCameraState.supportsRecording,
    supportsSnapshot: virtualCameraState.supportsSnapshot,
    telemetry: {
      pan: virtualCameraState.pan,
      tilt: virtualCameraState.tilt,
      zoom: virtualCameraState.zoom
    }
  };
}

/**
 * Connect to a camera and retrieve stream URL
 */
async function getCameraStreamUrl(id) {
  if (id === 'virtual-camera') {
    return 'virtual-stream-mock';
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not initialized or offline. Scan again.');
  }

  try {
    const url = device.getUdpStreamUrl();
    addLog('info', 'stream', `Successfully retrieved RTSP Stream URL for camera ${id}`);
    return url;
  } catch (err) {
    addLog('error', 'stream', `Failed to get RTSP Stream URL for camera ${id}`, err);
    throw err;
  }
}

/**
 * Main PTZ command executor
 */
async function movePTZ(id, direction, requestedSpeed) {
  addLog('info', 'ptz', `PTZ Command: Move [${direction}] on Camera [${id}]`);

  // Parse speed factor
  const speed = Number(requestedSpeed !== undefined ? requestedSpeed : 0.5);
  
  if (id === 'virtual-camera') {
    // Update simulated speeds
    switch (direction.toLowerCase()) {
      case 'up':
        virtualCameraState.speed = { x: 0, y: 1, z: 0 };
        break;
      case 'down':
        virtualCameraState.speed = { x: 0, y: -1, z: 0 };
        break;
      case 'left':
        virtualCameraState.speed = { x: -1, y: 0, z: 0 };
        break;
      case 'right':
        virtualCameraState.speed = { x: 1, y: 0, z: 0 };
        break;
      case 'zoomin':
        virtualCameraState.speed = { x: 0, y: 0, z: 1 };
        break;
      case 'zoomout':
        virtualCameraState.speed = { x: 0, y: 0, z: -1 };
        break;
      case 'stop':
        virtualCameraState.speed = { x: 0, y: 0, z: 0 };
        break;
      default:
        break;
    }
    return { success: true, telemetry: { pan: virtualCameraState.pan, tilt: virtualCameraState.tilt, zoom: virtualCameraState.zoom } };
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not connected or offline');
  }

  if (!device.services.ptz) {
    throw new Error('This camera does not support PTZ functions');
  }

  try {
    let x = 0, y = 0, z = 0;

    switch (direction.toLowerCase()) {
      case 'up': y = speed; break;
      case 'down': y = -speed; break;
      case 'left': x = -speed; break;
      case 'right': x = speed; break;
      case 'zoomin': z = speed; break;
      case 'zoomout': z = -speed; break;
      case 'stop':
        await device.ptzStop();
        return { success: true };
    }

    const params = {
      speed: { x, y, z },
      timeout: 10 // safety fallback timeout
    };

    await device.ptzMove(params);
    return { success: true };
  } catch (err) {
    addLog('error', 'ptz', `Failed to execute PTZ continuous move on ${id}`, err);
    throw err;
  }
}

/**
 * Return to PTZ home position
 */
async function goHome(id) {
  addLog('info', 'ptz', `PTZ Command: Move Home on Camera [${id}]`);

  if (id === 'virtual-camera') {
    virtualCameraState.pan = 0.0;
    virtualCameraState.tilt = 0.0;
    virtualCameraState.zoom = 1.0;
    virtualCameraState.speed = { x: 0, y: 0, z: 0 };
    return { success: true, telemetry: { pan: virtualCameraState.pan, tilt: virtualCameraState.tilt, zoom: virtualCameraState.zoom } };
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not connected');
  }

  try {
    const profile = device.getCurrentProfile();
    const profileToken = profile.token;
    const ptzXaddr = device.services.ptz.xaddr;

    const body = `<tptz:GotoHomePosition><tptz:ProfileToken>${profileToken}</tptz:ProfileToken></tptz:GotoHomePosition>`;
    await sendSoapRequest(ptzXaddr, body, 'http://www.onvif.org/ver20/ptz/wsdl/GotoHomePosition');
    
    return { success: true };
  } catch (err) {
    addLog('error', 'ptz', `Failed to move camera ${id} to home position`, err);
    throw err;
  }
}

/**
 * Presets: Get presets, Save Preset, Recall Preset
 */
async function getPresets(id) {
  if (id === 'virtual-camera') {
    return virtualCameraState.presets;
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not connected');
  }

  try {
    const profile = device.getCurrentProfile();
    const profileToken = profile.token;
    const ptzXaddr = device.services.ptz.xaddr;

    const body = `<tptz:GetPresets><tptz:ProfileToken>${profileToken}</tptz:ProfileToken></tptz:GetPresets>`;
    const responseXml = await sendSoapRequest(ptzXaddr, body, 'http://www.onvif.org/ver20/ptz/wsdl/GetPresets');

    // Simple regex parser for presets
    const presets = [];
    const presetRegex = /<[^:>]+:PTZPreset\s+token="([^"]+)"[^>]*>\s*<[^:>]+:Name>([^<]+)<\/[^>]+:Name>/g;
    let match;
    while ((match = presetRegex.exec(responseXml)) !== null) {
      presets.push({
        token: match[1],
        name: match[2]
      });
    }

    return presets;
  } catch (err) {
    addLog('error', 'ptz', `Failed to load presets for camera ${id}`, err);
    return []; // Return empty list rather than throwing
  }
}

async function recallPreset(id, presetToken) {
  addLog('info', 'ptz', `PTZ Command: Recall Preset [${presetToken}] on Camera [${id}]`);

  if (id === 'virtual-camera') {
    const pr = virtualCameraState.presets.find(p => p.token === presetToken);
    if (pr) {
      virtualCameraState.pan = pr.pan;
      virtualCameraState.tilt = pr.tilt;
      virtualCameraState.zoom = pr.zoom;
      virtualCameraState.speed = { x: 0, y: 0, z: 0 };
      return { success: true, telemetry: { pan: virtualCameraState.pan, tilt: virtualCameraState.tilt, zoom: virtualCameraState.zoom } };
    }
    throw new Error('Preset token not found');
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not connected');
  }

  try {
    const profile = device.getCurrentProfile();
    const profileToken = profile.token;
    const ptzXaddr = device.services.ptz.xaddr;

    const body = `<tptz:GotoPreset>
      <tptz:ProfileToken>${profileToken}</tptz:ProfileToken>
      <tptz:PresetToken>${presetToken}</tptz:PresetToken>
    </tptz:GotoPreset>`;

    await sendSoapRequest(ptzXaddr, body, 'http://www.onvif.org/ver20/ptz/wsdl/GotoPreset');
    return { success: true };
  } catch (err) {
    addLog('error', 'ptz', `Failed to recall preset ${presetToken} on camera ${id}`, err);
    throw err;
  }
}

async function savePreset(id, presetName, presetToken) {
  addLog('info', 'ptz', `PTZ Command: Save Preset [${presetName}] (${presetToken || 'new'}) on Camera [${id}]`);

  if (id === 'virtual-camera') {
    const token = presetToken || String(virtualCameraState.presets.length + 1);
    const existingIndex = virtualCameraState.presets.findIndex(p => p.token === token);
    
    const newPreset = {
      token,
      name: presetName,
      pan: virtualCameraState.pan,
      tilt: virtualCameraState.tilt,
      zoom: virtualCameraState.zoom
    };

    if (existingIndex >= 0) {
      virtualCameraState.presets[existingIndex] = newPreset;
    } else {
      virtualCameraState.presets.push(newPreset);
    }
    
    return { success: true, presets: virtualCameraState.presets };
  }

  const device = activeDevices.get(id);
  if (!device) {
    throw new Error('Camera not connected');
  }

  try {
    const profile = device.getCurrentProfile();
    const profileToken = profile.token;
    const ptzXaddr = device.services.ptz.xaddr;

    let body = `<tptz:SetPreset>
      <tptz:ProfileToken>${profileToken}</tptz:ProfileToken>
      <tptz:PresetName>${presetName}</tptz:PresetName>`;
    
    if (presetToken) {
      body += `<tptz:PresetToken>${presetToken}</tptz:PresetToken>`;
    }
    body += `</tptz:SetPreset>`;

    const responseXml = await sendSoapRequest(ptzXaddr, body, 'http://www.onvif.org/ver20/ptz/wsdl/SetPreset');
    
    // Parse returned preset token
    const tokenMatch = /<[^:>]+:PresetToken>([^<]+)<\/[^>]+:PresetToken>/.exec(responseXml);
    const savedToken = tokenMatch ? tokenMatch[1] : presetToken || '1';

    return { success: true, token: savedToken };
  } catch (err) {
    addLog('error', 'ptz', `Failed to save preset on camera ${id}`, err);
    throw err;
  }
}

module.exports = {
  discoverCameras,
  getCameraStreamUrl,
  movePTZ,
  goHome,
  getPresets,
  recallPreset,
  savePreset,
  getVirtualCameraState: () => virtualCameraState
};
