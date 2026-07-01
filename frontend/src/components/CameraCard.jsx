import React from 'react';
import { FiCamera, FiCheckCircle, FiXCircle, FiSliders, FiWifi } from 'react-icons/fi';
import { motion } from 'framer-motion';

export function CameraCard({ camera, onClick }) {
  const isOnline = camera.status === 'online';

  return (
    <motion.div
      onClick={onClick}
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      className="glass-card overflow-hidden cursor-pointer relative flex flex-col h-[280px] rounded-2xl group"
    >
      {/* Visual Live Stream Thumbnail Preview */}
      <div className="relative h-40 w-full bg-[#070a13] flex items-center justify-center border-b border-white/5 overflow-hidden">
        {isOnline ? (
          camera.id === 'virtual-camera' ? (
            // Animated simulation grid preview for virtual
            <div className="absolute inset-0 flex items-center justify-center opacity-85 group-hover:scale-105 transition-transform duration-700">
              <div className="absolute top-2 left-2 text-[8px] font-mono bg-black/60 px-1.5 py-0.5 rounded text-indigo-400 font-semibold uppercase">
                Interactive Canvas
              </div>
              {/* Static visual layout */}
              <div className="w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 flex flex-col items-center justify-center text-center p-4">
                <FiCamera className="text-3xl text-indigo-400/50 mb-2 group-hover:text-indigo-400 group-hover:scale-110 transition-all duration-300" />
                <span className="text-[10px] tracking-wider text-slate-500 font-semibold font-mono uppercase">VIRTUAL ENVIRONMENT</span>
              </div>
            </div>
          ) : (
            // MJPEG stream for real cameras inside the thumbnail
            <img 
              src={`http://localhost:5000/api/stream/mjpeg/${camera.id}`} 
              alt={camera.name} 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-70 group-hover:opacity-90"
              onError={(e) => {
                e.target.onerror = null; 
                e.target.parentNode.innerHTML = '<div class="text-xs text-slate-500 font-mono">NO THUMBNAIL STREAM</div>';
              }}
            />
          )
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-600">
            <FiXCircle className="text-3xl mb-2 text-red-500/50" />
            <span className="text-[10px] font-semibold tracking-wider font-mono uppercase">CAMERA DISCONNECTED</span>
          </div>
        )}

        {/* Floating overlays: PTZ support and signal */}
        {isOnline && (
          <div className="absolute top-3 right-3 flex items-center space-x-1.5">
            {camera.supportsPTZ && (
              <span className="flex items-center space-x-1 bg-indigo-500/90 text-white font-mono font-bold text-[8px] px-2 py-1 rounded-md tracking-wider shadow-md">
                <FiSliders className="text-[9px]" />
                <span>PTZ Enabled</span>
              </span>
            )}
            
            <span className="flex items-center bg-black/60 border border-white/10 text-emerald-400 font-mono font-semibold text-[8px] px-2 py-1 rounded-md">
              <FiWifi className="mr-0.5 animate-pulse" />
              <span>100%</span>
            </span>
          </div>
        )}
      </div>

      {/* Info Body */}
      <div className="p-4 flex flex-col justify-between flex-grow">
        <div>
          <h3 className="font-bold text-white text-sm tracking-wide truncate group-hover:text-indigo-400 transition-colors">
            {camera.name}
          </h3>
          <p className="text-xs font-semibold text-slate-500 font-mono mt-0.5">
            {camera.ip}
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-white/5 pt-3">
          <div className="flex items-center space-x-1.5">
            {isOnline ? (
              <>
                <FiCheckCircle className="text-emerald-400 text-sm" />
                <span className="text-[10px] font-bold text-emerald-400 tracking-wider">ONLINE</span>
              </>
            ) : (
              <>
                <FiXCircle className="text-red-500 text-sm" />
                <span className="text-[10px] font-bold text-red-500 tracking-wider">OFFLINE</span>
              </>
            )}
          </div>
          
          <span className="text-[10px] text-slate-500 font-semibold font-mono tracking-wider">
            {camera.manufacturer.toUpperCase()}
          </span>
        </div>
      </div>

    </motion.div>
  );
}
