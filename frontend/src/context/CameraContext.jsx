import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const CameraContext = createContext(null);

export const CameraProvider = ({ children }) => {
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [logs, setLogs] = useState([]);
  const [systemStatus, setSystemStatus] = useState({ online: true, ffmpegAvailable: false });

  const scanCameras = async () => {
    try {
      setScanning(true);
      const list = await api.getCameras();
      setCameras(list);
      
      // If we had a selected camera, preserve it or update it with fresh metadata
      if (selectedCamera) {
        const fresh = list.find(c => c.id === selectedCamera.id);
        if (fresh) {
          setSelectedCamera(fresh);
        }
      }
    } catch (err) {
      console.error('Failed to discover cameras:', err);
    } finally {
      setScanning(false);
    }
  };

  const getCameraDetails = async (id) => {
    try {
      const details = await api.getCamera(id);
      return details;
    } catch (err) {
      console.error(`Failed to get camera ${id} details:`, err);
      throw err;
    }
  };

  const fetchLogs = async () => {
    try {
      const logList = await api.getLogs();
      setLogs(logList);
    } catch (err) {
      console.error('Failed to load system logs:', err);
    }
  };

  const clearSystemLogs = async () => {
    try {
      await api.clearLogs();
      setLogs([]);
    } catch (err) {
      console.error('Failed to clear logs:', err);
    }
  };

  const checkStatus = async () => {
    try {
      const status = await api.getStatus();
      setSystemStatus(status);
    } catch (err) {
      console.error('Status check failed:', err);
      setSystemStatus({ online: false, ffmpegAvailable: false });
    }
  };

  useEffect(() => {
    scanCameras();
    fetchLogs();
    checkStatus();
    
    // Poll logs and status every 4 seconds
    const interval = setInterval(() => {
      fetchLogs();
      checkStatus();
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <CameraContext.Provider value={{
      cameras,
      selectedCamera,
      setSelectedCamera,
      scanning,
      scanCameras,
      getCameraDetails,
      logs,
      refreshLogs: fetchLogs,
      clearLogs: clearSystemLogs,
      systemStatus
    }}>
      {children}
    </CameraContext.Provider>
  );
};

export const useCameras = () => {
  const context = useContext(CameraContext);
  if (!context) {
    throw new Error('useCameras must be used within a CameraProvider');
  }
  return context;
};
