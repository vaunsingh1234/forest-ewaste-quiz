import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Motion } from '@capacitor/motion';

const clamp = (value, limit = 1) => Math.max(-limit, Math.min(limit, Number.isFinite(value) ? value : 0));

export function useTilt({ enabled = true } = {}) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [motionAllowed, setMotionAllowed] = useState(true);
  const target = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setMotionAllowed(!preference.matches);
    updatePreference();
    preference.addEventListener?.('change', updatePreference);
    return () => preference.removeEventListener?.('change', updatePreference);
  }, []);

  useEffect(() => {
    if (!enabled || !motionAllowed) {
      setTilt({ x: 0, y: 0 });
      return undefined;
    }

    let disposed = false;
    let frame = 0;
    let listener;
    let orientationEnabled = false;
    let current = { x: 0, y: 0 };
    const setTarget = (x, y) => {
      target.current = { x: clamp(x), y: clamp(y) };
      if (!frame) frame = requestAnimationFrame(smoothFrame);
    };
    const smoothFrame = () => {
      frame = 0;
      if (document.hidden || !motionAllowed) return;
      const next = {
        x: current.x + (target.current.x - current.x) * 0.12,
        y: current.y + (target.current.y - current.y) * 0.12,
      };
      const dx = target.current.x - next.x;
      const dy = target.current.y - next.y;
      if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.004) {
        current = target.current;
      } else {
        current = next;
      }
      setTilt(previous => (
        Math.abs(previous.x - current.x) + Math.abs(previous.y - current.y) < 0.002
          ? previous
          : current
      ));
      if (current.x !== target.current.x || current.y !== target.current.y) {
        frame = requestAnimationFrame(smoothFrame);
      }
    };
    const handleAccel = ({ accelerationIncludingGravity }) => {
      if (!accelerationIncludingGravity) return;
      setTarget(accelerationIncludingGravity.y / 7, accelerationIncludingGravity.x / 7);
    };
    const handleOrientation = event => setTarget((event.gamma || 0) / 35, (event.beta || 0) / 45);
    const handleMouseMove = event => {
      setTarget((event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2,
        (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2);
    };
    const resetTarget = () => setTarget(0, 0);
    const addOrientation = () => {
      if (!orientationEnabled && !disposed) {
        orientationEnabled = true;
        window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      }
    };

    if (Capacitor.isNativePlatform()) {
      Motion.addListener('accel', handleAccel).then(handle => {
        if (disposed) handle.remove();
        else listener = handle;
      }).catch(() => {});
    } else if ('DeviceOrientationEvent' in window) {
      const OrientationEvent = window.DeviceOrientationEvent;
      if (typeof OrientationEvent.requestPermission === 'function') {
        const askPermission = () => {
          OrientationEvent.requestPermission().then(permission => {
            if (permission === 'granted') addOrientation();
          }).catch(() => {});
        };
        window.addEventListener('pointerdown', askPermission, { once: true, passive: true });
        listener = { remove: () => window.removeEventListener('pointerdown', askPermission) };
      } else {
        addOrientation();
      }
    }

    const isMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (isMouse) window.addEventListener('pointermove', handleMouseMove, { passive: true });
    window.addEventListener('blur', resetTarget);
    document.addEventListener('visibilitychange', resetTarget);

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      listener?.remove?.();
      if (orientationEnabled) window.removeEventListener('deviceorientation', handleOrientation);
      if (isMouse) window.removeEventListener('pointermove', handleMouseMove);
      window.removeEventListener('blur', resetTarget);
      document.removeEventListener('visibilitychange', resetTarget);
    };
  }, [enabled, motionAllowed]);

  return tilt;
}
