import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  FiArrowLeft, FiMaximize, FiMinimize, FiTv, 
  FiRadio, FiActivity, FiClock, FiVideo
} from 'react-icons/fi';
import { useCameras } from '../context/CameraContext';
import { useSettings } from '../context/SettingsContext';
import { CameraStream } from '../components/CameraStream';
import { PTZControls } from '../components/PTZControls';
import { usePTZKeyboard } from '../hooks/usePTZKeyboard';

export function CameraViewer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getCameraDetails } = useCameras();
  const { settings } = useSettings();

  const [camera, setCamera] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewerSpeed, setViewerSpeed] = useState(settings.ptzSpeed);
  
  // Custom temporary protocol selector for active stream overriding
  const [activeProtocol, setActiveProtocol] = useState(settings.streamType);

  const viewerContainerRef = useRef(null);

  // 1. Fetch camera details & presets
  useEffect(() => {
    let active = true;
    const fetchDetails = async () => {
      try {
        setLoading(true);
        const data = await getCameraDetails(id);
        if (active) {
          setCamera(data);
          setError(null);
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setError('Failed to initialize connection. Verify that the camera is online.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchDetails();
    return () => { active = false; };
  }, [id]);

  // 2. Sync local speed control on settings load
  useEffect(() => {
    setViewerSpeed(settings.ptzSpeed);
    setActiveProtocol(settings.streamType);
  }, [settings]);

  // 3. Keep HUD clock ticking
  useEffect(() => {
    const clock = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(clock);
  }, []);

  // 4. Keyboard hook attachment
  usePTZKeyboard(camera?.id, viewerSpeed, camera?.status === 'online');

  // 5. Fullscreen event handling
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleFullscreenToggle = () => {
    if (!viewerContainerRef.current) return;
    
    if (!document.fullscreenElement) {
      viewerContainerRef.current.requestFullscreen().catch(err => {
        console.error('Fullscreen request rejected', err);
      });
    } else {
      document.exitFullscreen();
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-64px)] w-full flex-col items-center justify-center space-y-3 bg-[#0b0f19]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 font-medium tracking-wide">CONNECTING CHANNEL INTERFACE...</p>
      </div>
    );
  }

  if (error || !camera) {
    return (
      <div className="flex h-[calc(100vh-64px)] w-full flex-col items-center justify-center bg-[#0b0f19] px-6 text-center space-y-6">
        <div className="w-16 h-16 bg-red-950/20 border border-red-500/25 rounded-full flex items-center justify-center text-red-500 text-3xl">⚠️</div>
        <div>
          <h3 className="font-extrabold text-white text-lg tracking-wide">Camera Offline</h3>
          <p className="text-slate-500 text-sm max-w-sm mt-1">{error || 'Unable to retrieve configuration details.'}</p>
        </div>
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 border border-white/5 hover:border-white/10 rounded-xl text-slate-300 font-semibold text-xs tracking-wider transition cursor-pointer"
        >
          <FiArrowLeft /> RETURN TO DASHBOARD
        </button>
      </div>
    );
  }

  return (
    <div 
      ref={viewerContainerRef} 
      className="flex flex-col bg-[#070a13] text-[#f3f4f6] min-h-[calc(100vh-64px)] p-6 space-y-6 w-full"
    >
      {/* Top Header Controls Overlay */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate('/')}
            title="Return to Dashboard"
            className="p-2.5 bg-slate-900 border border-white/5 hover:border-white/10 hover:bg-slate-800 rounded-xl transition cursor-pointer active:scale-95"
          >
            <FiArrowLeft className="text-slate-400 text-sm" />
          </button>
          
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-bold text-white text-md tracking-wide">{camera.name}</h2>
              <span className="flex items-center gap-1 text-[9px] font-mono font-bold bg-emerald-950/20 border border-emerald-500/20 px-2 py-0.5 rounded text-emerald-400">
                LIVE
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5">{camera.ip}</p>
          </div>
        </div>

        {/* Telemetry metrics bar */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold font-mono text-slate-400">
          
          {/* Recording Badge */}
          <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-950/20 border border-red-500/20 rounded-lg text-red-400">
            <span className="w-1.5 h-1.5 bg-red-500 rounded-full rec-indicator"></span>
            <span className="text-[10px]">RECORDING ACTIVE</span>
          </div>

          {/* Time Badge */}
          <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-lg text-slate-300">
            <FiClock className="text-slate-500" />
            <span className="text-[10px]">{currentTime}</span>
          </div>

          {/* Fullscreen Button */}
          <button
            onClick={handleFullscreenToggle}
            className="p-2 bg-slate-900 border border-white/5 hover:border-white/10 hover:bg-slate-800 rounded-lg transition cursor-pointer active:scale-95 flex items-center justify-center text-slate-400 hover:text-white"
          >
            {isFullscreen ? <FiMinimize className="text-sm" /> : <FiMaximize className="text-sm" />}
          </button>
        </div>
      </div>

      {/* Grid: 2/3 Video, 1/3 Controls and Info */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
        {/* Stream player container (takes 3 cols) */}
        <div className="lg:col-span-3 flex flex-col h-[400px] sm:h-[450px] lg:h-[520px]">
          <CameraStream cameraId={camera.id} streamType={activeProtocol} />
        </div>

        {/* Protocol Selectors & Telemetry info (takes 1 col) */}
        <div className="flex flex-col space-y-6">
          
          {/* Stream Selector */}
          <div className="p-5 glass-panel rounded-2xl flex flex-col space-y-4">
            <h4 className="text-xs font-semibold tracking-wider text-slate-400 font-mono flex items-center gap-1.5 uppercase border-b border-white/5 pb-2">
              <FiRadio className="text-indigo-400" /> Stream Type Override
            </h4>
            
            <div className="flex flex-col space-y-2">
              {[
                { type: 'webrtc', label: '1. WebRTC Protocol' },
                { type: 'jsmpeg', label: '2. WebSocket (JSMpeg)' },
                { type: 'mjpeg', label: '3. MJPEG Transcode' },
                { type: 'hls', label: '4. HLS Segment Feed' }
              ].map((proto) => {
                const isSelected = activeProtocol === proto.type;
                return (
                  <button
                    key={proto.type}
                    onClick={() => setActiveProtocol(proto.type)}
                    className={`text-left px-4 py-2.5 rounded-xl font-semibold text-xs tracking-wide border transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-indigo-600/10 border-indigo-500/50 text-indigo-400 font-bold'
                        : 'bg-slate-950/20 border-white/5 text-slate-400 hover:text-slate-200 hover:border-white/10'
                    }`}
                  >
                    <span>{proto.label}</span>
                    {isSelected && <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick HUD guide */}
          <div className="p-5 bg-indigo-950/15 border border-indigo-500/10 rounded-2xl text-xs flex flex-col space-y-3">
            <h4 className="text-xs font-semibold tracking-wider text-indigo-300 font-mono uppercase border-b border-indigo-500/10 pb-2 flex items-center gap-1.5">
              <FiActivity className="text-indigo-400" /> Keyboard Telemetry
            </h4>
            <div className="font-mono text-[10px] text-slate-400 space-y-2">
              <div className="flex justify-between">
                <span>[W] / [Arrow Up]</span>
                <span className="text-indigo-300 font-bold">Tilt Up</span>
              </div>
              <div className="flex justify-between">
                <span>[S] / [Arrow Down]</span>
                <span className="text-indigo-300 font-bold">Tilt Down</span>
              </div>
              <div className="flex justify-between">
                <span>[A] / [Arrow Left]</span>
                <span className="text-indigo-300 font-bold">Pan Left</span>
              </div>
              <div className="flex justify-between">
                <span>[D] / [Arrow Right]</span>
                <span className="text-indigo-300 font-bold">Pan Right</span>
              </div>
              <div className="flex justify-between">
                <span>[Z] / [X]</span>
                <span className="text-indigo-300 font-bold">Zoom In / Out</span>
              </div>
              <div className="flex justify-between">
                <span>[SPACE]</span>
                <span className="text-red-400 font-bold">PTZ Stop</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* D-Pad controls under the player */}
      <PTZControls 
        cameraId={camera.id} 
        speed={viewerSpeed} 
        onSpeedChange={setViewerSpeed}
        initialPresets={camera.presets}
      />
    </div>
  );
}
