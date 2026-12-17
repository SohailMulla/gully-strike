'use client';
import { useEffect, useRef, useState } from 'react';

export default function TouchControls({ gameRef, onPause }) {
  const baseRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef(null);
  const held = useRef({});

  // A press ends wherever the finger ends: releasing outside the button, or a cancelled
  // pointer, still drops that button's trigger. Multi-touch stays correct because each
  // button remembers the pointer id that pressed it.
  useEffect(() => {
    const release = (e) => {
      for (const name of Object.keys(held.current)) {
        if (held.current[name] === e.pointerId) {
          delete held.current[name];
          if (gameRef.current) gameRef.current.setButton(name, false);
        }
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [gameRef]);

  function apply(e) {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2);
    let dy = (e.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    setKnob({ x: dx, y: dy });
    const g = gameRef.current;
    if (g) {
      g.setStick(dx, dy);
      g.setButton('sprint', Math.hypot(dx, dy) > 0.88 && dy < -0.2);
    }
  }

  function release() {
    activeId.current = null;
    setKnob({ x: 0, y: 0 });
    const g = gameRef.current;
    if (g) {
      g.setStick(0, 0);
      g.setButton('sprint', false);
    }
  }

  const hold = (name) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        /* synthetic pointer */
      }
      held.current[name] = e.pointerId;
      gameRef.current && gameRef.current.setButton(name, true);
      e.currentTarget.classList.add('on');
    },
    onLostPointerCapture: (e) => {
      gameRef.current && gameRef.current.setButton(name, false);
      e.currentTarget.classList.remove('on');
    },
    onPointerUp: (e) => {
      e.preventDefault();
      delete held.current[name];
      gameRef.current && gameRef.current.setButton(name, false);
      e.currentTarget.classList.remove('on');
    },
    onPointerCancel: (e) => {
      delete held.current[name];
      gameRef.current && gameRef.current.setButton(name, false);
      e.currentTarget.classList.remove('on');
    },
    onPointerLeave: (e) => {
      gameRef.current && gameRef.current.setButton(name, false);
      e.currentTarget.classList.remove('on');
    },
  });

  return (
    <div className="touch">
      <div
        className="stick-area"
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          activeId.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch (err) {
            /* synthetic or already-released pointer */
          }
          apply(e);
        }}
        onPointerMove={(e) => {
          if (activeId.current !== e.pointerId) return;
          e.preventDefault();
          apply(e);
        }}
        onPointerUp={(e) => {
          if (activeId.current !== e.pointerId) return;
          release();
        }}
        onPointerCancel={release}
      >
        <div className="stick-base" />
        <div
          className="stick-knob"
          style={{ transform: 'translate(' + knob.x * 34 + 'px,' + knob.y * 34 + 'px)' }}
        />
      </div>

      <button className="tbtn fire" {...hold('fire')}>
        FIRE
      </button>
      <button className="tbtn reload" {...hold('ads')}>
        AIM
      </button>
      <button
        className="tbtn ads"
        onPointerDown={(e) => {
          e.preventDefault();
          gameRef.current && gameRef.current.reload();
        }}
      >
        RELOAD
      </button>
      <button
        className="tbtn jump"
        onPointerDown={(e) => {
          e.preventDefault();
          gameRef.current && gameRef.current.jump();
        }}
      >
        JUMP
      </button>
      <button className="tbtn crouch" {...hold('crouch')}>
        LOW
      </button>
      <button
        className="tbtn pause"
        onPointerDown={(e) => {
          e.preventDefault();
          onPause();
        }}
      >
        II
      </button>
    </div>
  );
}
