import { useEffect, useRef } from 'react';
import { movePTZ } from '../services/api';

const KEY_MAP = {
  // Directions
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  // Zoom
  KeyZ: 'zoomin',
  KeyX: 'zoomout',
  // Stop
  Space: 'stop'
};

/**
 * Custom hook to bind keyboard shortcuts for PTZ camera control.
 * Prevents keydown repeat flooding.
 * 
 * @param {string} cameraId - Active camera ID
 * @param {number} speed - Movement speed (0.0 to 1.0)
 * @param {boolean} isEnabled - Toggle listeners
 */
export function usePTZKeyboard(cameraId, speed, isEnabled = true) {
  const activeKeys = useRef(new Set());
  const speedRef = useRef(speed);
  const cameraIdRef = useRef(cameraId);

  // Keep references fresh without resetting listeners
  useEffect(() => {
    speedRef.current = speed;
    cameraIdRef.current = cameraId;
  }, [speed, cameraId]);

  useEffect(() => {
    if (!isEnabled || !cameraId) return;

    const handleKeyDown = async (event) => {
      // Do not run keyboard shortcuts if typing in input fields
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        return;
      }

      const key = event.code;
      const direction = KEY_MAP[key];
      
      if (!direction) return;
      event.preventDefault(); // Stop default browser scrolling (space/arrows)

      // Guard: If the key is already pressed, do not trigger duplicate calls
      if (activeKeys.current.has(key)) {
        return;
      }

      activeKeys.current.add(key);
      
      try {
        await movePTZ(cameraIdRef.current, direction, speedRef.current);
      } catch (err) {
        console.error(`Failed to trigger keyboard move: ${direction}`, err);
      }
    };

    const handleKeyUp = async (event) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        return;
      }

      const key = event.code;
      if (!KEY_MAP[key]) return;

      activeKeys.current.delete(key);

      // Trigger stop command when a command key is released
      try {
        await movePTZ(cameraIdRef.current, 'stop');
      } catch (err) {
        console.error('Failed to trigger keyboard stop', err);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      
      // Safety clean up: send stop if unmounting during move
      if (activeKeys.current.size > 0 && cameraIdRef.current) {
        movePTZ(cameraIdRef.current, 'stop').catch(() => {});
        activeKeys.current.clear();
      }
    };
  }, [isEnabled, cameraId]);
}
