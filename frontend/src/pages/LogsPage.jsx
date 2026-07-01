import React, { useState } from 'react';
import { FiTerminal, FiTrash2, FiSearch, FiSliders } from 'react-icons/fi';
import { useCameras } from '../context/CameraContext';
import { motion } from 'framer-motion';

export function LogsPage() {
  const { logs, clearLogs } = useCameras();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.message.toLowerCase().includes(search.toLowerCase()) ||
                          (log.details && log.details.toLowerCase().includes(search.toLowerCase()));
    const matchesLevel = levelFilter === 'all' || log.level === levelFilter;
    const matchesCategory = categoryFilter === 'all' || log.category === categoryFilter;
    
    return matchesSearch && matchesLevel && matchesCategory;
  });

  const getLevelBadgeClass = (level) => {
    switch (level) {
      case 'error':
        return 'bg-red-950/20 border-red-500/30 text-red-400';
      case 'warn':
        return 'bg-amber-950/20 border-amber-500/30 text-amber-400';
      case 'info':
      default:
        return 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400';
    }
  };

  const getCategoryBadgeClass = (category) => {
    switch (category) {
      case 'ptz':
        return 'bg-purple-950/20 border-purple-500/20 text-purple-400';
      case 'discovery':
        return 'bg-indigo-950/20 border-indigo-500/20 text-indigo-400';
      case 'stream':
        return 'bg-cyan-950/20 border-cyan-500/20 text-cyan-400';
      case 'settings':
        return 'bg-pink-950/20 border-pink-500/20 text-pink-400';
      case 'system':
      default:
        return 'bg-slate-900 border-white/5 text-slate-400';
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <FiTerminal className="text-indigo-400" /> Operational Console
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real-time diagnostics tracking PTZ movement triggers, camera handshakes, and errors
          </p>
        </div>

        {/* Clear logs */}
        <button
          onClick={() => { if (confirm('Are you sure you want to clear console history?')) clearLogs(); }}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-950/20 border border-red-500/20 hover:bg-red-950/45 hover:border-red-500/50 rounded-xl text-red-400 font-semibold text-xs tracking-wider transition cursor-pointer active:scale-95"
        >
          <FiTrash2 className="text-sm" />
          <span>CLEAR HISTORY</span>
        </button>
      </div>

      {/* Filter panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 glass-panel rounded-2xl mb-8">
        {/* Search */}
        <div className="relative">
          <FiSearch className="absolute left-4 top-3 text-slate-500" />
          <input
            type="text"
            placeholder="Search console logs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2 text-xs glass-input"
          />
        </div>

        {/* Level filter */}
        <div className="flex items-center space-x-2">
          <FiSliders className="text-slate-500 flex-shrink-0 text-sm" />
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs glass-input bg-[#0b0f19]"
          >
            <option value="all">All Levels</option>
            <option value="info">INFO</option>
            <option value="warn">WARNING</option>
            <option value="error">ERROR</option>
          </select>
        </div>

        {/* Category filter */}
        <div className="flex items-center space-x-2">
          <FiSliders className="text-slate-500 flex-shrink-0 text-sm" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs glass-input bg-[#0b0f19]"
          >
            <option value="all">All Categories</option>
            <option value="ptz">PTZ Commands</option>
            <option value="discovery">Discovery Scans</option>
            <option value="stream">Streaming Events</option>
            <option value="settings">Portal Settings</option>
            <option value="system">Core System</option>
          </select>
        </div>
      </div>

      {/* Logger Console Display */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-white/5">
        <div className="bg-slate-950/60 px-5 py-3 border-b border-white/5 flex items-center justify-between text-xs text-slate-400 font-mono">
          <span className="font-semibold">CONSOLE FEED</span>
          <span>{filteredLogs.length} LINES SHOWN</span>
        </div>

        <div className="p-4 max-h-[500px] overflow-y-auto font-mono text-xs divide-y divide-white/5 space-y-1">
          {filteredLogs.length > 0 ? (
            filteredLogs.map((log, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                className="py-3 flex flex-col md:flex-row md:items-center gap-3 md:gap-4 hover:bg-white/[0.01] transition-colors"
              >
                {/* Timestamp */}
                <span className="text-[10px] text-slate-500 w-24 flex-shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>

                {/* Badges */}
                <div className="flex space-x-2 w-44 flex-shrink-0">
                  <span className={`px-2 py-0.5 rounded text-[8px] font-bold border ${getLevelBadgeClass(log.level)} uppercase`}>
                    {log.level}
                  </span>
                  
                  <span className={`px-2 py-0.5 rounded text-[8px] font-bold border ${getCategoryBadgeClass(log.category)} uppercase`}>
                    {log.category}
                  </span>
                </div>

                {/* Msg text */}
                <div className="flex-grow">
                  <p className="text-slate-300 font-semibold">{log.message}</p>
                  {log.details && (
                    <pre className="mt-1.5 p-2.5 bg-black/60 border border-white/5 rounded-lg text-[10px] text-red-400/80 overflow-x-auto whitespace-pre-wrap">
                      {log.details}
                    </pre>
                  )}
                </div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-16 text-slate-500 flex flex-col items-center justify-center">
              <span className="text-2xl mb-2">📟</span>
              <span>Console buffer is empty or filters returned no matches.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
