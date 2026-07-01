import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiSliders, FiActivity, FiTerminal, FiTv } from 'react-icons/fi';
import { useCameras } from '../context/CameraContext';

export function Header() {
  const location = useLocation();
  const { systemStatus } = useCameras();

  const isLinkActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-[#0b0f19]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl h-16 items-center justify-between px-6">
        
        {/* Brand Logo & Title */}
        <Link to="/" className="flex items-center space-x-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 border border-indigo-500/20 group-hover:border-indigo-500/50 group-hover:bg-indigo-600/20 transition-all duration-300">
            <FiTv className="text-xl text-indigo-400 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <h1 className="text-md font-bold tracking-tight text-white group-hover:text-indigo-300 transition-colors">
              SATATYA PTZ
            </h1>
            <p className="text-[10px] text-slate-500 font-mono tracking-wider font-semibold">
              CCTV CONTROL PORTAL
            </p>
          </div>
        </Link>

        {/* Center Navigation Links */}
        <nav className="flex space-x-1">
          <Link
            to="/"
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold tracking-wider rounded-lg transition-all ${
              isLinkActive('/') 
                ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 shadow-inner' 
                : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <FiTv /> <span>DASHBOARD</span>
          </Link>

          <Link
            to="/settings"
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold tracking-wider rounded-lg transition-all ${
              isLinkActive('/settings') 
                ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 shadow-inner' 
                : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <FiSliders /> <span>SETTINGS</span>
          </Link>

          <Link
            to="/logs"
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold tracking-wider rounded-lg transition-all ${
              isLinkActive('/logs') 
                ? 'bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 shadow-inner' 
                : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            <FiTerminal /> <span>SYSTEM CONSOLE</span>
          </Link>
        </nav>

        {/* Status Badges */}
        <div className="flex items-center space-x-3 font-mono text-[10px] font-semibold">
          {systemStatus.online ? (
            <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-950/20 border border-emerald-500/20 rounded-full text-emerald-400">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
              <span>PORTAL ONLINE</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-950/20 border border-red-500/20 rounded-full text-red-400">
              <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
              <span>PORTAL OFFLINE</span>
            </div>
          )}

          {systemStatus.ffmpegAvailable && (
            <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-950/20 border border-indigo-500/20 rounded-full text-indigo-400">
              <FiActivity />
              <span>FFMPEG ACTIVE</span>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
