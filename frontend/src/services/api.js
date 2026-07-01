import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const client = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 8000
});

// APIs
export const getCameras = async () => {
  const response = await client.get('/cameras');
  return response.data;
};

export const getCamera = async (id) => {
  const response = await client.get(`/camera/${id}`);
  return response.data;
};

export const getStreamConfig = async (id, protocol) => {
  const params = protocol ? { protocol } : {};
  const response = await client.get(`/camera/${id}/stream`, { params });
  return response.data;
};

export const sendWebRtcOffer = async (id, offer) => {
  const response = await client.post(`/stream/webrtc/${id}`, { offer });
  return response.data;
};

export const movePTZ = async (cameraId, direction, speed) => {
  // map zoomin/zoomout/stop/home/up/down/left/right
  const endpoint = `/ptz/${direction.toLowerCase()}`;
  const response = await client.post(endpoint, { cameraId, speed });
  return response.data;
};

export const sendPreset = async (cameraId, action, presetToken, presetName) => {
  const response = await client.post('/ptz/preset', {
    cameraId,
    action,
    presetToken,
    presetName
  });
  return response.data;
};

export const getSettings = async () => {
  const response = await client.get('/settings');
  return response.data;
};

export const saveSettings = async (settings) => {
  const response = await client.post('/settings', settings);
  return response.data;
};

export const getLogs = async () => {
  const response = await client.get('/logs');
  return response.data;
};

export const clearLogs = async () => {
  const response = await client.post('/logs/clear');
  return response.data;
};

export const getHealth = async () => {
  const response = await client.get('/health');
  return response.data;
};

export const getStatus = async () => {
  const response = await client.get('/status');
  return response.data;
};

export default {
  getCameras,
  getCamera,
  getStreamConfig,
  sendWebRtcOffer,
  movePTZ,
  sendPreset,
  getSettings,
  saveSettings,
  getLogs,
  clearLogs,
  getHealth,
  getStatus
};
