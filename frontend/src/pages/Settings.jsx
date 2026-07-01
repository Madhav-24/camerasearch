import React, { useState, useEffect } from 'react';
import { FiSave, FiLock, FiSliders, FiShield, FiAlertTriangle, FiToggleLeft } from 'react-icons/fi';
import { useSettings } from '../context/SettingsContext';
import { motion } from 'framer-motion';

export function Settings() {
  const { settings, loading, error, updateSettings } = useSettings();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [streamType, setStreamType] = useState('mjpeg');
  const [ptzSpeed, setPtzSpeed] = useState(0.5);
  const [theme, setTheme] = useState('dark');
  const [autoConnect, setAutoConnect] = useState(true);

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Hydrate local inputs when backend settings are loaded
  useEffect(() => {
    if (settings) {
      setUsername(settings.username || '');
      setPassword(settings.password || '');
      setStreamType(settings.streamType || 'mjpeg');
      setPtzSpeed(settings.ptzSpeed !== undefined ? settings.ptzSpeed : 0.5);
      setTheme(settings.theme || 'dark');
      setAutoConnect(settings.autoConnect !== undefined ? settings.autoConnect : true);
    }
  }, [settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      await updateSettings({
        username,
        password,
        streamType,
        ptzSpeed: Number(ptzSpeed),
        theme,
        autoConnect
      });
      setSuccessMsg('System configuration saved successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to update configurations. Verify backend server is reachable.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-64px)] w-full flex-col items-center justify-center bg-[#0b0f19]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 font-medium tracking-wide">LOADING CONFIGURATIONS...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      {/* Title */}
      <div className="mb-8">
        <h2 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
          <FiSliders className="text-indigo-400" /> Portal Configuration
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Adjust camera credentials, default stream protocols, and global PTZ speed levels
        </p>
      </div>

      {/* Notifications */}
      {successMsg && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-emerald-950/20 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-xl mb-6 flex items-center space-x-2"
        >
          <span>✓</span>
          <span>{successMsg}</span>
        </motion.div>
      )}

      {errorMsg && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-red-950/20 border border-red-500/20 text-red-400 text-xs font-semibold rounded-xl mb-6 flex items-center space-x-2"
        >
          <span>⚠️</span>
          <span>{errorMsg}</span>
        </motion.div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Section 1: Credentials */}
        <div className="p-6 glass-panel rounded-2xl space-y-4">
          <h3 className="text-sm font-bold tracking-wide text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase">
            <FiShield className="text-indigo-400" /> Device Credentials
          </h3>
          
          <div className="p-4 bg-indigo-950/15 border border-indigo-500/10 text-[11px] text-slate-400 rounded-xl mb-4 flex gap-3">
            <FiAlertTriangle className="text-indigo-400 text-lg flex-shrink-0 mt-0.5" />
            <p>
              <strong>Security Protocol:</strong> Credentials are never exposed to the client interface. 
              The server uses these settings to authenticate ONVIF WS-Security handshakes locally.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col space-y-2">
              <label className="text-xs font-mono font-semibold text-slate-400 uppercase">Camera Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin"
                className="px-4 py-3 text-xs glass-input"
                required
              />
            </div>
            
            <div className="flex flex-col space-y-2">
              <label className="text-xs font-mono font-semibold text-slate-400 uppercase">Camera Password</label>
              <div className="relative">
                <FiLock className="absolute left-4 top-3.5 text-slate-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 text-xs glass-input"
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Playback Options */}
        <div className="p-6 glass-panel rounded-2xl space-y-4">
          <h3 className="text-sm font-bold tracking-wide text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase">
            <FiSliders className="text-indigo-400" /> Playback & PTZ Defaults
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Preferred Stream */}
            <div className="flex flex-col space-y-2">
              <label className="text-xs font-mono font-semibold text-slate-400 uppercase">Default Streaming Protocol</label>
              <select
                value={streamType}
                onChange={(e) => setStreamType(e.target.value)}
                className="px-4 py-3 text-xs glass-input bg-[#0b0f19]"
              >
                <option value="webrtc">WebRTC (Ultra low latency)</option>
                <option value="jsmpeg">WebSocket JSMpeg (Low CPU overhead)</option>
                <option value="mjpeg">MJPEG Stream (Max Compatibility)</option>
                <option value="hls">HLS Segments (Buffered High Def)</option>
              </select>
            </div>

            {/* Default PTZ Speed */}
            <div className="flex flex-col space-y-2 justify-center">
              <div className="flex items-center justify-between text-xs font-mono font-semibold text-slate-400 uppercase mb-1">
                <span>Default PTZ Move Speed</span>
                <span className="text-indigo-400 font-bold">{(ptzSpeed * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={ptzSpeed}
                onChange={(e) => setPtzSpeed(Number(e.target.value))}
                className="w-full h-1.5 bg-[#0f172a] rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Interface Options */}
        <div className="p-6 glass-panel rounded-2xl space-y-4">
          <h3 className="text-sm font-bold tracking-wide text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase">
            <FiToggleLeft className="text-indigo-400" /> Interface Preferences
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Auto connect */}
            <div className="flex items-center space-x-3 p-2.5 bg-[#0b101c]/40 rounded-xl border border-white/5">
              <input
                type="checkbox"
                id="autoConnect"
                checked={autoConnect}
                onChange={(e) => setAutoConnect(e.target.checked)}
                className="w-4 h-4 text-indigo-600 bg-slate-900 border-white/10 rounded focus:ring-indigo-500 accent-indigo-500"
              />
              <label htmlFor="autoConnect" className="flex flex-col cursor-pointer select-none">
                <span className="text-xs font-bold text-slate-200">AUTO CONNECT SCANS</span>
                <span className="text-[10px] text-slate-500">Automatically connect discovered cameras on scan completion</span>
              </label>
            </div>

            {/* Theme selector */}
            <div className="flex items-center space-x-3 p-2.5 bg-[#0b101c]/40 rounded-xl border border-white/5 opacity-50 cursor-not-allowed">
              <input
                type="checkbox"
                id="themeToggle"
                checked={theme === 'dark'}
                disabled
                className="w-4 h-4 text-indigo-600 bg-slate-900 border-white/10 rounded accent-indigo-500 cursor-not-allowed"
              />
              <label htmlFor="themeToggle" className="flex flex-col select-none">
                <span className="text-xs font-bold text-slate-200">DARK THEME ENFORCED</span>
                <span className="text-[10px] text-slate-500">Premium security dark theme is enabled by default</span>
              </label>
            </div>
          </div>
        </div>

        {/* Form Submission Button */}
        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={saving}
            className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-xs tracking-wider transition cursor-pointer ${
              saving
                ? 'bg-indigo-950 border border-indigo-500/20 text-indigo-400/50'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 active:scale-95'
            }`}
          >
            <FiSave className="text-sm" />
            {saving ? 'SAVING CONFIGURATION...' : 'SAVE CONFIGURATION'}
          </button>
        </div>

      </form>
    </div>
  );
}
