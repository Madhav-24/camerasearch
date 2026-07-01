import React, { useState, useEffect } from 'react';
import { 
  FiArrowUp, FiArrowDown, FiArrowLeft, FiArrowRight,
  FiZoomIn, FiZoomOut, FiHome, FiBookmark, FiZap,
  FiPlay, FiSquare
} from 'react-icons/fi';
import { movePTZ, sendPreset } from '../services/api';

export function PTZControls({ cameraId, speed, onSpeedChange, initialPresets = [] }) {
  const [presets, setPresets] = useState(initialPresets);
  const [patrolling, setPatrolling] = useState(false);
  const [activeDirection, setActiveDirection] = useState(null);

  // Sync initial presets on load
  useEffect(() => {
    setPresets(initialPresets);
  }, [initialPresets]);

  // Handle continuous movement on mouse hold
  const handleMouseDown = async (direction) => {
    if (!cameraId) return;
    setActiveDirection(direction);
    try {
      await movePTZ(cameraId, direction, speed);
    } catch (err) {
      console.error(`MouseDown PTZ failed: ${direction}`, err);
    }
  };

  const handleMouseUp = async () => {
    if (!cameraId) return;
    setActiveDirection(null);
    try {
      await movePTZ(cameraId, 'stop');
    } catch (err) {
      console.error('MouseUp Stop failed', err);
    }
  };

  // Preset operations
  const handlePresetRecall = async (token) => {
    if (!cameraId) return;
    try {
      const res = await sendPreset(cameraId, 'recall', token);
      console.log(`Recalled preset: ${token}`);
    } catch (err) {
      console.error(`Preset recall failed: ${token}`, err);
    }
  };

  const handlePresetSave = async (token, name) => {
    if (!cameraId) return;
    try {
      const res = await sendPreset(cameraId, 'save', token, name);
      console.log(`Saved preset: ${name} (Token ${token})`);
      // Update local state
      const existing = presets.findIndex(p => p.token === token);
      const updated = [...presets];
      if (existing >= 0) {
        updated[existing] = { token, name };
      } else {
        updated.push({ token, name });
      }
      setPresets(updated);
    } catch (err) {
      console.error(`Preset save failed: ${token}`, err);
    }
  };

  // Home position trigger
  const handleGoHome = async () => {
    if (!cameraId) return;
    try {
      await movePTZ(cameraId, 'home');
    } catch (err) {
      console.error('Move Home failed', err);
    }
  };

  // Stop trigger
  const handleStop = async () => {
    if (!cameraId) return;
    try {
      await movePTZ(cameraId, 'stop');
    } catch (err) {
      console.error('Stop command failed', err);
    }
  };

  // Patrol Mode loop
  useEffect(() => {
    if (!patrolling || !cameraId) return;

    let patrolTimer;
    let step = 0;

    const executePatrolStep = async () => {
      try {
        if (step % 2 === 0) {
          await movePTZ(cameraId, 'left', 0.3);
        } else {
          await movePTZ(cameraId, 'right', 0.3);
        }
        step++;
        patrolTimer = setTimeout(executePatrolStep, 4000); // toggle direction every 4s
      } catch (err) {
        console.error('Patrol step failed', err);
      }
    };

    executePatrolStep();

    return () => {
      clearTimeout(patrolTimer);
      if (cameraId) {
        movePTZ(cameraId, 'stop').catch(() => {});
      }
    };
  }, [patrolling, cameraId]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 glass-panel rounded-2xl">
      {/* 1. D-Pad Directional Controls */}
      <div className="flex flex-col items-center justify-center space-y-4">
        <h4 className="text-xs font-semibold tracking-wider text-slate-400 font-mono flex items-center gap-1.5 uppercase">
          <FiZap className="text-indigo-400" /> Directional Control
        </h4>
        
        <div className="relative w-48 h-48 bg-[#0b101c] rounded-full border border-white/5 shadow-inner flex items-center justify-center">
          {/* Inner Joystick / Stop / Home Button */}
          <button 
            onClick={handleGoHome}
            title="Home Position"
            className="w-14 h-14 bg-slate-900 border border-white/10 hover:border-indigo-500/50 hover:bg-slate-800 rounded-full flex items-center justify-center text-slate-300 hover:text-indigo-400 shadow-md transition-all active:scale-90 z-10 cursor-pointer"
          >
            <FiHome className="text-xl" />
          </button>

          {/* Up Arrow */}
          <button
            onMouseDown={() => handleMouseDown('up')}
            onMouseUp={handleMouseUp}
            onTouchStart={() => handleMouseDown('up')}
            onTouchEnd={handleMouseUp}
            title="Tilt Up (Hold)"
            className={`absolute top-2 w-12 h-12 dpad-btn ${activeDirection === 'up' ? 'bg-indigo-600/30 text-indigo-400 border-indigo-500' : ''}`}
          >
            <FiArrowUp className="text-xl" />
          </button>

          {/* Down Arrow */}
          <button
            onMouseDown={() => handleMouseDown('down')}
            onMouseUp={handleMouseUp}
            onTouchStart={() => handleMouseDown('down')}
            onTouchEnd={handleMouseUp}
            title="Tilt Down (Hold)"
            className={`absolute bottom-2 w-12 h-12 dpad-btn ${activeDirection === 'down' ? 'bg-indigo-600/30 text-indigo-400 border-indigo-500' : ''}`}
          >
            <FiArrowDown className="text-xl" />
          </button>

          {/* Left Arrow */}
          <button
            onMouseDown={() => handleMouseDown('left')}
            onMouseUp={handleMouseUp}
            onTouchStart={() => handleMouseDown('left')}
            onTouchEnd={handleMouseUp}
            title="Pan Left (Hold)"
            className={`absolute left-2 w-12 h-12 dpad-btn ${activeDirection === 'left' ? 'bg-indigo-600/30 text-indigo-400 border-indigo-500' : ''}`}
          >
            <FiArrowLeft className="text-xl" />
          </button>

          {/* Right Arrow */}
          <button
            onMouseDown={() => handleMouseDown('right')}
            onMouseUp={handleMouseUp}
            onTouchStart={() => handleMouseDown('right')}
            onTouchEnd={handleMouseUp}
            title="Pan Right (Hold)"
            className={`absolute right-2 w-12 h-12 dpad-btn ${activeDirection === 'right' ? 'bg-indigo-600/30 text-indigo-400 border-indigo-500' : ''}`}
          >
            <FiArrowRight className="text-xl" />
          </button>
        </div>
      </div>

      {/* 2. Zoom & Speed Controls */}
      <div className="flex flex-col justify-between space-y-6">
        <div>
          <h4 className="text-xs font-semibold tracking-wider text-slate-400 font-mono flex items-center gap-1.5 uppercase mb-4">
            <FiZap className="text-indigo-400" /> Zoom & Focus
          </h4>
          <div className="grid grid-cols-2 gap-4">
            <button
              onMouseDown={() => handleMouseDown('zoomin')}
              onMouseUp={handleMouseUp}
              onTouchStart={() => handleMouseDown('zoomin')}
              onTouchEnd={handleMouseUp}
              className="flex items-center justify-center gap-2 py-3 bg-[#111827] border border-white/5 hover:border-indigo-500/50 hover:bg-slate-800 rounded-xl text-slate-300 hover:text-indigo-400 transition cursor-pointer"
            >
              <FiZoomIn className="text-lg" />
              <span className="text-xs font-semibold">ZOOM IN</span>
            </button>
            
            <button
              onMouseDown={() => handleMouseDown('zoomout')}
              onMouseUp={handleMouseUp}
              onTouchStart={() => handleMouseDown('zoomout')}
              onTouchEnd={handleMouseUp}
              className="flex items-center justify-center gap-2 py-3 bg-[#111827] border border-white/5 hover:border-indigo-500/50 hover:bg-slate-800 rounded-xl text-slate-300 hover:text-indigo-400 transition cursor-pointer"
            >
              <FiZoomOut className="text-lg" />
              <span className="text-xs font-semibold">ZOOM OUT</span>
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-mono font-semibold text-slate-400 mb-2 uppercase">
            <span>PTZ Speed Velocity</span>
            <span className="text-indigo-400 font-bold">{(speed * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="w-full h-1.5 bg-[#0f172a] rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
            <span>SLOW</span>
            <span>FAST</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleStop}
            className="flex items-center justify-center gap-2 py-2.5 bg-red-950/20 border border-red-500/20 hover:bg-red-950/45 hover:border-red-500/50 rounded-xl text-red-400 font-semibold text-xs tracking-wider transition cursor-pointer"
          >
            <FiSquare /> STOP MOVE
          </button>

          <button
            onClick={() => setPatrolling(!patrolling)}
            className={`flex items-center justify-center gap-2 py-2.5 border rounded-xl font-semibold text-xs tracking-wider transition cursor-pointer ${
              patrolling 
                ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-400' 
                : 'bg-slate-950/20 border-white/5 hover:border-indigo-500/30 text-slate-300'
            }`}
          >
            <FiPlay /> {patrolling ? 'PATROL ON' : 'AUTO PATROL'}
          </button>
        </div>
      </div>

      {/* 3. Camera Presets Panel */}
      <div className="flex flex-col space-y-4">
        <h4 className="text-xs font-semibold tracking-wider text-slate-400 font-mono flex items-center gap-1.5 uppercase">
          <FiBookmark className="text-indigo-400" /> Presets Storage
        </h4>

        <div className="flex-1 flex flex-col justify-between space-y-3">
          {[1, 2, 3].map((num) => {
            const token = String(num);
            const savedPreset = presets.find(p => p.token === token);
            const defaultName = `Preset ${num}`;
            const displayName = savedPreset ? savedPreset.name : '(Empty Slot)';

            return (
              <div 
                key={token} 
                className="flex items-center justify-between p-2.5 bg-[#0b101c]/60 border border-white/5 rounded-xl text-xs hover:border-white/10 transition"
              >
                <div className="flex flex-col">
                  <span className="font-semibold text-slate-300 font-mono text-[10px] text-indigo-400/80">SLOT 0{num}</span>
                  <span className="font-semibold text-slate-200 truncate max-w-40">{displayName}</span>
                </div>

                <div className="flex space-x-2">
                  {/* Recall Button */}
                  <button
                    onClick={() => handlePresetRecall(token)}
                    disabled={!savedPreset}
                    className={`px-3 py-1.5 font-semibold text-[10px] rounded-lg tracking-wider transition cursor-pointer ${
                      savedPreset 
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md' 
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    RECALL
                  </button>

                  {/* Save Button */}
                  <button
                    onClick={() => {
                      const nameInput = prompt(`Enter preset name for Slot ${num}:`, savedPreset?.name || defaultName);
                      if (nameInput) {
                        handlePresetSave(token, nameInput);
                      }
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[10px] rounded-lg tracking-wider border border-white/5 transition cursor-pointer"
                  >
                    SAVE
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
