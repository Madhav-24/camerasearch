import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { getStreamConfig, sendWebRtcOffer } from '../services/api';
import virtualCameraImg from '../assets/virtual-camera.png';

export function CameraStream({ cameraId, streamType: activeStreamType }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [streamConfig, setStreamConfig] = useState(null);
  const [virtualCoords, setVirtualCoords] = useState({ pan: 0, tilt: 0, zoom: 1 });

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const jsmpegPlayerRef = useRef(null);
  const hlsRef = useRef(null);
  const peerConnectionRef = useRef(null);
  
  // Virtual Camera simulator refs
  const simImageRef = useRef(null);
  const simAnimRef = useRef(null);

  // 1. Fetch stream configuration on change
  useEffect(() => {
    if (!cameraId) return;

    let isMounted = true;
    setLoading(true);
    setError(null);
    setStreamConfig(null);

    // Clean up previous players
    cleanupPlayers();

    const fetchConfig = async () => {
      try {
        const config = await getStreamConfig(cameraId, activeStreamType);
        if (isMounted) {
          setStreamConfig(config);
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to get stream config:', err);
        if (isMounted) {
          setError('Failed to establish stream connection.');
          setLoading(false);
        }
      }
    };

    fetchConfig();

    return () => {
      isMounted = false;
      cleanupPlayers();
    };
  }, [cameraId, activeStreamType]);

  const cleanupPlayers = () => {
    // Stop HLS
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    // Stop JSMpeg
    if (jsmpegPlayerRef.current) {
      try {
        jsmpegPlayerRef.current.destroy();
      } catch (e) {}
      jsmpegPlayerRef.current = null;
    }
    // Stop WebRTC
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    // Stop Sim loop
    if (simAnimRef.current) {
      cancelAnimationFrame(simAnimRef.current);
      simAnimRef.current = null;
    }
  };

  // 2. Poll Virtual Coordinates for Telemetry sync
  useEffect(() => {
    if (cameraId !== 'virtual-camera') return;

    let active = true;
    const fetchVirtualState = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/camera/virtual-camera');
        const data = await response.json();
        if (active && data.telemetry) {
          setVirtualCoords(data.telemetry);
        }
      } catch (e) {}
    };

    const interval = setInterval(fetchVirtualState, 150);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [cameraId]);

  // 3. Render Virtual Camera Canvas PTZ simulator
  useEffect(() => {
    if (cameraId !== 'virtual-camera' || loading) return;

    const img = new Image();
    img.src = virtualCameraImg;
    simImageRef.current = img;

    const renderLoop = () => {
      const canvas = canvasRef.current;
      if (!canvas || !simImageRef.current) return;

      const ctx = canvas.getContext('2d');
      const w = canvas.width = canvas.clientWidth || 800;
      const h = canvas.height = canvas.clientHeight || 450;
      
      const srcImg = simImageRef.current;
      if (srcImg.complete && srcImg.naturalWidth > 0) {
        // Crop calculations based on pan, tilt, zoom
        const zoom = virtualCoords.zoom;
        
        // Size of cropped window on original source image
        const cropW = srcImg.naturalWidth / zoom;
        const cropH = srcImg.naturalHeight / zoom;
        
        // Pan maps -1.0..1.0 to horizontal offsets on image.
        // Center pan (0) means crop is in the center of the image.
        const maxOffsetX = (srcImg.naturalWidth - cropW) / 2;
        const maxOffsetY = (srcImg.naturalHeight - cropH) / 2;
        
        const cropX = maxOffsetX + (virtualCoords.pan * maxOffsetX);
        const cropY = maxOffsetY - (virtualCoords.tilt * maxOffsetY); // Invert tilt for visual intuition

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(srcImg, cropX, cropY, cropW, cropH, 0, 0, w, h);

        // Draw HUD overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(15, 15, 230, 95);
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(15, 15, 230, 95);

        ctx.fillStyle = '#10b981';
        ctx.font = '12px "JetBrains Mono", monospace';
        ctx.fillText('📡 SIMULATION FEED', 25, 35);
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`PAN:  ${virtualCoords.pan.toFixed(2)}`, 25, 55);
        ctx.fillText(`TILT: ${virtualCoords.tilt.toFixed(2)}`, 25, 70);
        ctx.fillText(`ZOOM: ${virtualCoords.zoom.toFixed(2)}x`, 25, 85);
        
        // Draw crosshair
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.25)';
        ctx.beginPath();
        ctx.moveTo(w/2 - 15, h/2); ctx.lineTo(w/2 + 15, h/2);
        ctx.moveTo(w/2, h/2 - 15); ctx.lineTo(w/2, h/2 + 15);
        ctx.stroke();
      } else {
        // Draw Loading screen
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#6366f1';
        ctx.font = '16px sans-serif';
        ctx.fillText('INITIALIZING VIRTUAL ENVIRONMENT...', w / 2 - 130, h / 2);
      }

      simAnimRef.current = requestAnimationFrame(renderLoop);
    };

    img.onload = () => {
      simAnimRef.current = requestAnimationFrame(renderLoop);
    };

    return () => {
      if (simAnimRef.current) {
        cancelAnimationFrame(simAnimRef.current);
      }
    };
  }, [cameraId, virtualCoords, loading]);

  // 4. Instantiate WebRTC / HLS / JSMpeg players based on protocol
  useEffect(() => {
    if (!streamConfig || cameraId === 'virtual-camera') return;

    const { type, url } = streamConfig;

    if (type === 'hls') {
      const video = videoRef.current;
      if (!video) return;

      if (Hls.isSupported()) {
        const hls = new Hls({
          maxBufferLength: 4,
          maxMaxBufferLength: 6,
          enableWorker: true
        });
        hls.loadSource(url);
        hls.attachMedia(video);
        hlsRef.current = hls;

        hls.on(Hls.Events.ERROR, function (event, data) {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                hls.recoverMediaError();
                break;
              default:
                setError('HLS Stream playback failed');
                break;
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      }
    } 
    else if (type === 'jsmpeg') {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Load JSMpeg script dynamically if not available
      const initJsmpeg = () => {
        try {
          jsmpegPlayerRef.current = new window.JSMpeg.Player(url, {
            canvas: canvas,
            autoplay: true,
            audio: false,
            videoBufferSize: 512 * 1024,
            onSourceEstablished: () => setLoading(false)
          });
        } catch (e) {
          console.error(e);
          setError('Failed to load WebSocket JSMpeg stream.');
        }
      };

      if (!window.JSMpeg) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/gh/phoboslab/jsmpeg/jsmpeg.min.js';
        script.onload = initJsmpeg;
        document.body.appendChild(script);
      } else {
        initJsmpeg();
      }
    } 
    else if (type === 'webrtc') {
      const video = videoRef.current;
      if (!video) return;

      // WebRTC setup
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerConnectionRef.current = pc;

      pc.ontrack = (event) => {
        if (video) video.srcObject = event.streams[0];
      };

      // Create dummy audio/video receivers to generate offer
      pc.addTransceiver('video', { direction: 'recvonly' });

      pc.createOffer()
        .then(offer => pc.setLocalDescription(offer))
        .then(async () => {
          try {
            const res = await sendWebRtcOffer(cameraId, pc.localDescription);
            await pc.setRemoteDescription(new RTCSessionDescription(res.answer));
          } catch (err) {
            console.error('WebRTC offer negotiation failed, falling back to JSMpeg', err);
            setError('WebRTC unavailable. Falling back to alternative stream...');
          }
        });
    }
  }, [streamConfig, cameraId]);

  return (
    <div className="relative w-full h-full bg-[#060810] flex items-center justify-center overflow-hidden rounded-xl border border-white/5">
      {/* 1. Loading State Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-slate-950/80 z-20 flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-slate-400 font-medium tracking-wide">CONNECTING TO VIDEO PROTOCOL...</span>
        </div>
      )}

      {/* 2. Error State Overlay */}
      {error && !loading && (
        <div className="absolute inset-0 bg-slate-950/95 z-20 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-16 h-16 bg-red-950/30 border border-red-500/30 text-red-500 rounded-full flex items-center justify-center text-2xl font-bold">⚠️</div>
          <div className="space-y-1">
            <h4 className="text-white font-semibold text-lg">Stream Connection Failure</h4>
            <p className="text-slate-400 text-sm max-w-sm">{error}</p>
          </div>
          <button 
            onClick={() => { setError(null); setLoading(true); setStreamConfig({ ...streamConfig }); }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition text-white font-semibold text-xs rounded-lg shadow-lg shadow-indigo-600/30 cursor-pointer"
          >
            RECONNECT STREAM
          </button>
        </div>
      )}

      {/* 3. Player canvas/video containers depending on protocol */}
      {cameraId === 'virtual-camera' ? (
        <canvas 
          ref={canvasRef} 
          className="w-full h-full object-cover cursor-crosshair" 
        />
      ) : streamConfig?.type === 'mjpeg' ? (
        <img 
          src={streamConfig.url} 
          alt="CCTV stream" 
          className="w-full h-full object-cover"
          onLoad={() => setLoading(false)}
          onError={() => {
            setError('MJPEG stream connection timed out or offline.');
            setLoading(false);
          }}
        />
      ) : streamConfig?.type === 'jsmpeg' ? (
        <canvas 
          ref={canvasRef} 
          className="w-full h-full object-cover" 
        />
      ) : (
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          autoPlay
          muted
          playsInline
          onPlay={() => setLoading(false)}
          onError={() => setError('HTML5 video stream decoding error.')}
        />
      )}

      {/* Connection Indicator overlay */}
      {!loading && !error && (
        <div className="absolute top-4 right-4 flex items-center space-x-2 bg-black/60 px-3 py-1.5 rounded-full border border-white/5 backdrop-blur-md z-10 text-[10px] tracking-wider font-semibold font-mono text-indigo-400">
          <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping"></span>
          <span>{streamConfig?.type ? streamConfig.type.toUpperCase() : 'MOCK'} FEED</span>
        </div>
      )}
    </div>
  );
}
