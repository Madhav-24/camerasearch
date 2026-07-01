import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiRefreshCw, FiSearch, FiSliders, FiVideo } from 'react-icons/fi';
import { useCameras } from '../context/CameraContext';
import { CameraCard } from '../components/CameraCard';
import { motion } from 'framer-motion';

export function Dashboard() {
  const navigate = useNavigate();
  const { cameras, scanning, scanCameras } = useCameras();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPTZ, setFilterPTZ] = useState(false);

  // Filter list
  const filteredCameras = cameras.filter(camera => {
    const matchesSearch = camera.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          camera.ip.includes(searchQuery);
    const matchesPTZ = !filterPTZ || camera.supportsPTZ;
    return matchesSearch && matchesPTZ;
  });

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      {/* Title block */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <FiVideo className="text-indigo-400" /> Active Video Channels
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Discovering and controlling ONVIF cameras on your local network
          </p>
        </div>

        {/* Scan Button */}
        <button
          onClick={scanCameras}
          disabled={scanning}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs tracking-wider transition cursor-pointer ${
            scanning
              ? 'bg-indigo-950/40 border border-indigo-500/20 text-indigo-400/60'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 active:scale-95'
          }`}
        >
          <FiRefreshCw className={`text-sm ${scanning ? 'animate-spin' : ''}`} />
          {scanning ? 'SCANNING NETWORK...' : 'SCAN FOR CAMERAS'}
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-4 p-4 glass-panel rounded-2xl mb-8">
        {/* Search Input */}
        <div className="relative flex-grow w-full">
          <FiSearch className="absolute left-4 top-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search by camera name or IP address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 text-xs glass-input"
          />
        </div>

        {/* PTZ Filter Toggle */}
        <button
          onClick={() => setFilterPTZ(!filterPTZ)}
          className={`flex items-center justify-center gap-2 px-5 py-3 border text-xs font-semibold rounded-xl w-full sm:w-auto transition cursor-pointer ${
            filterPTZ
              ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400'
              : 'bg-slate-900/30 border-white/5 text-slate-400 hover:text-white hover:border-white/10'
          }`}
        >
          <FiSliders />
          <span>PTZ ENABLED ONLY</span>
        </button>
      </div>

      {/* Scanning status banner */}
      {scanning && (
        <div className="w-full flex items-center justify-center p-12 bg-slate-950/20 rounded-2xl border border-white/5 border-dashed mb-8">
          <div className="flex flex-col items-center space-y-3">
            <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-400 text-xs font-semibold tracking-wider font-mono uppercase">WS-Discovery Probing IP Subnets...</p>
          </div>
        </div>
      )}

      {/* Grid List */}
      {!scanning && filteredCameras.length > 0 ? (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredCameras.map((camera) => (
            <CameraCard
              key={camera.id}
              camera={camera}
              onClick={() => navigate(`/camera/${camera.id}`)}
            />
          ))}
        </motion.div>
      ) : !scanning ? (
        <div className="flex flex-col items-center justify-center text-center p-16 glass-panel rounded-2xl">
          <div className="w-16 h-16 bg-slate-900 border border-white/5 rounded-full flex items-center justify-center text-2xl text-slate-400 mb-4">
            🔍
          </div>
          <h3 className="font-bold text-white tracking-wide text-lg">No Cameras Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
            We couldn't detect any active ONVIF devices. Make sure your cameras are connected to the same LAN.
          </p>
          <button
            onClick={scanCameras}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl transition cursor-pointer"
          >
            SCAN AGAIN
          </button>
        </div>
      ) : null}
    </div>
  );
}
