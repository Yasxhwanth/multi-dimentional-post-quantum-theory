import React, { useEffect, useRef } from 'react';
import { soundFX } from '../services/soundEffects';

interface BellSideProps {
  side: 'left' | 'right';
  bellRef: React.RefObject<HTMLDivElement | null>;
  clapperRef: React.RefObject<SVGCircleElement | null>;
  onTap: (side: 'left' | 'right') => void;
}

/** Single Neo-Brutalist hanging bell cluster (crimson ribbon bow pinned + golden jingle bell pendulum) */
const HangingBellUnit: React.FC<BellSideProps> = ({ side, bellRef, clapperRef, onTap }) => {
  const baseRest = side === 'left' ? -5 : 5;

  return (
    <button
      type="button"
      onClick={() => onTap(side)}
      aria-label={`Ring ${side} Christmas jingle bell`}
      title="Tap or tilt your phone to jingle!"
      className={`pointer-events-auto cursor-pointer select-none group relative focus:outline-none ${
        side === 'left' ? 'ml-1.5 sm:ml-4' : 'mr-1.5 sm:mr-4'
      }`}
    >
      {/* Fixed Crimson Velvet Bow + Holly anchored directly to top bar underside */}
      <svg
        width="34"
        height="16"
        viewBox="0 0 38 18"
        className="relative z-20 mx-auto -mb-2 drop-shadow-[1.5px_1.5px_0px_#111] w-[28px] h-[13px] sm:w-[34px] sm:h-[16px]"
        fill="none"
      >
        {/* Holly side leaves */}
        <path d="M12 10 L3 7 L6 13 Z" fill="#189941" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M26 10 L35 7 L32 13 Z" fill="#189941" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" />
        {/* Red ribbon bow loops */}
        <path d="M19 9 C12 1, 5 5, 11 13 C14 14, 17 11, 19 9 Z" fill="#EB1C2D" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
        <path d="M19 9 C26 1, 33 5, 27 13 C24 14, 21 11, 19 9 Z" fill="#EB1C2D" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
        {/* Knot */}
        <circle cx="19" cy="9" r="3.6" fill="#FF384A" stroke="#111" strokeWidth="2" />
      </svg>

      {/* Swinging Bell Pendulum (rotates cleanly around top center pivot!) */}
      <div
        ref={bellRef}
        style={{
          transform: `rotate(${baseRest}deg)`,
          transformOrigin: 'top center',
          willChange: 'transform',
        }}
        className="relative z-10 origin-top group-hover:scale-110 transition-transform duration-150"
      >
        <svg
          viewBox="0 0 44 50"
          className="w-[34px] h-[39px] sm:w-[42px] sm:h-[48px] drop-shadow-[2.5px_2.5px_0px_#111]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Hanging cord */}
          <line x1="22" y1="0" x2="22" y2="8" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />

          {/* Hanging ring */}
          <circle cx="22" cy="9" r="3" fill="#FFE600" stroke="#111" strokeWidth="2" />

          {/* Clapper ball peeking at bottom (swings slightly more for realistic rattle) */}
          <circle
            ref={clapperRef}
            cx="22"
            cy="42"
            r="4.8"
            fill="#F59E0B"
            stroke="#111"
            strokeWidth="2.3"
          />

          {/* Main Neo-Brutalist brass jingle bell */}
          <path
            d="M22 11 C13 11, 10 18, 9.5 27 L6 36 C5.4 37.8, 6.8 39.5, 9 39.5 L35 39.5 C37.2 39.5, 38.6 37.8, 38 36 L34.5 27 C34 18, 31 11, 22 11 Z"
            fill="#FFE600"
            stroke="#111"
            strokeWidth="2.7"
            strokeLinejoin="round"
          />

          {/* Crisp specular highlight */}
          <path
            d="M15.5 17 C14 21, 13.5 26, 12 32"
            stroke="#FFFBEB"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Decorative jingle bell slit & star notch */}
          <path
            d="M15 29 Q22 33 29 29"
            stroke="#111"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="15" cy="29" r="1.8" fill="#111" />
          <circle cx="29" cy="29" r="1.8" fill="#111" />

          {/* Rim shadow band */}
          <line x1="8.5" y1="36.2" x2="35.5" y2="36.2" stroke="#D97706" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
        </svg>
      </div>
    </button>
  );
};

/**
 * Twin Hanging Christmas Jingle Bells anchored under the top Navbar edges.
 * Reacts smoothly to phone tilt (`deviceorientation`), phone shakes (`devicemotion`),
 * desktop cursor breeze (`mousemove`), and direct taps.
 */
export const HangingJingleBells: React.FC = () => {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const leftClapperRef = useRef<SVGCircleElement | null>(null);
  const rightClapperRef = useRef<SVGCircleElement | null>(null);

  const physRef = useRef({
    lAngle: -5,
    lVel: 0,
    rAngle: 5,
    rVel: 0,
    targetTilt: 0,
    lastGx: null as number | null,
    lastGy: null as number | null,
    lastJingleAt: 0,
    rafId: 0,
    running: false,
    permissionRequested: false,
  });

  const wakeLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const p = physRef.current;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      // Left & right slightly detuned spring constants for natural asynchronous swing
      const kLeft = 28;
      const kRight = 24;
      const damping = 3.1;

      const lRest = -4 + p.targetTilt;
      const rRest = 4 + p.targetTilt;

      const lAcc = -kLeft * (p.lAngle - lRest) - damping * p.lVel;
      const rAcc = -kRight * (p.rAngle - rRest) - damping * p.rVel;

      p.lVel += lAcc * dt;
      p.lAngle += p.lVel * dt;
      p.rVel += rAcc * dt;
      p.rAngle += p.rVel * dt;

      // Clamp hard physical stop ±48 deg
      if (p.lAngle > 48) { p.lAngle = 48; p.lVel *= -0.4; }
      if (p.lAngle < -48) { p.lAngle = -48; p.lVel *= -0.4; }
      if (p.rAngle > 48) { p.rAngle = 48; p.rVel *= -0.4; }
      if (p.rAngle < -48) { p.rAngle = -48; p.rVel *= -0.4; }

      if (leftRef.current) {
        leftRef.current.style.transform = `rotate(${p.lAngle.toFixed(2)}deg)`;
      }
      if (rightRef.current) {
        rightRef.current.style.transform = `rotate(${p.rAngle.toFixed(2)}deg)`;
      }
      if (leftClapperRef.current) {
        const cx = 22 + Math.max(-5, Math.min(5, -p.lAngle * 0.14));
        leftClapperRef.current.setAttribute('cx', cx.toFixed(2));
      }
      if (rightClapperRef.current) {
        const cx = 22 + Math.max(-5, Math.min(5, -p.rAngle * 0.14));
        rightClapperRef.current.setAttribute('cx', cx.toFixed(2));
      }

      const settled =
        Math.abs(p.lVel) < 0.08 &&
        Math.abs(p.rVel) < 0.08 &&
        Math.abs(p.lAngle - lRest) < 0.08 &&
        Math.abs(p.rAngle - rRest) < 0.08;

      if (settled) {
        p.running = false;
        p.rafId = 0;
        return;
      }

      p.rafId = requestAnimationFrame(step);
    };

    const wake = () => {
      if (!p.running) {
        p.running = true;
        lastTs = performance.now();
        p.rafId = requestAnimationFrame(step);
      }
    };
    wakeLoopRef.current = wake;

    // Phone tilt via gyroscope/accelerometer orientation (gamma: -90..90 deg roll)
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number' || Number.isNaN(e.gamma)) return;
      // Tilting phone clockwise (+gamma) swings hanging bells counter-clockwise relative to phone frame
      const nextTilt = Math.max(-34, Math.min(34, -e.gamma * 0.7));
      if (Math.abs(nextTilt - p.targetTilt) > 0.35) {
        p.targetTilt = nextTilt;
        wake();
      }
    };

    // Phone movement / shakes via accelerometer (`devicemotion`)
    const onMotion = (e: DeviceMotionEvent) => {
      const accel = e.acceleration;
      let ax = 0;
      let ay = 0;

      if (accel && typeof accel.x === 'number') {
        ax = accel.x || 0;
        ay = accel.y || 0;
      } else if (e.accelerationIncludingGravity && typeof e.accelerationIncludingGravity.x === 'number') {
        const gx = e.accelerationIncludingGravity.x || 0;
        const gy = e.accelerationIncludingGravity.y || 0;
        if (p.lastGx !== null && p.lastGy !== null) {
          ax = gx - p.lastGx;
          ay = gy - p.lastGy;
        }
        p.lastGx = gx;
        p.lastGy = gy;
      }

      const impulse = Math.max(-35, Math.min(35, -ax * 6.5 + (Math.abs(ay) > 2 ? (p.lVel >= 0 ? 1 : -1) * ay * 2.2 : 0)));
      if (Math.abs(impulse) > 1.8) {
        p.lVel += impulse * 1.15;
        p.rVel += impulse * 0.95;
        wake();

        const now = performance.now();
        if (Math.abs(impulse) > 11 && now - p.lastJingleAt > 480) {
          p.lastJingleAt = now;
          soundFX.playJingle(Math.min(1, Math.abs(impulse) / 24));
          navigator.vibrate?.(8);
        }
      }
    };

    // Subtle desktop cursor sway fallback when moving mouse
    const onMouseMove = (e: MouseEvent) => {
      const dx = Math.max(-24, Math.min(24, e.movementX || 0));
      if (Math.abs(dx) > 1.5) {
        p.lVel += -dx * 0.55;
        p.rVel += -dx * 0.45;
        wake();
      }
    };

    // iOS 13+ permission unlock on first user interaction anywhere on the page
    const unlockIOSMotion = () => {
      if (p.permissionRequested) return;
      p.permissionRequested = true;
      const DM = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
      const DO = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof DM?.requestPermission === 'function') {
        DM.requestPermission().catch(() => {});
      }
      if (typeof DO?.requestPermission === 'function') {
        DO.requestPermission().catch(() => {});
      }
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    window.addEventListener('devicemotion', onMotion, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('pointerdown', unlockIOSMotion, { once: true, passive: true });

    // Gentle celebratory sway on initial mount so visitors notice them!
    p.lVel = -85;
    p.rVel = 75;
    wake();

    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', unlockIOSMotion);
      if (p.rafId) cancelAnimationFrame(p.rafId);
      p.running = false;
      p.rafId = 0;
    };
  }, []);

  const handleTap = (side: 'left' | 'right') => {
    const p = physRef.current;
    // Also attempt iOS motion permission directly on bell tap
    const DM = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DM?.requestPermission === 'function') {
      DM.requestPermission().catch(() => {});
    }

    if (side === 'left') {
      p.lVel += p.lAngle > 0 ? -310 : 310;
      p.rVel += 95;
    } else {
      p.rVel += p.rAngle > 0 ? -310 : 310;
      p.lVel += -95;
    }
    wakeLoopRef.current();
    soundFX.playJingle(1.0);
    navigator.vibrate?.(12);
  };

  return (
    <div className="max-w-xl mx-auto relative pointer-events-none">
      <div className="absolute top-0 left-0 right-0 flex items-start justify-between px-1 sm:px-2 z-30">
        <HangingBellUnit side="left" bellRef={leftRef} clapperRef={leftClapperRef} onTap={handleTap} />
        <HangingBellUnit side="right" bellRef={rightRef} clapperRef={rightClapperRef} onTap={handleTap} />
      </div>
    </div>
  );
};
