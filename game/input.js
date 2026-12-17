// Keyboard, mouse (pointer lock, with a drag fallback) and the touch surface the HUD drives.
// Trigger state is rebuilt from scratch every frame: nothing here latches.

export function createInput(canvas) {
  const keys = new Set();
  const actions = [];
  const mouse = { fire: false, ads: false };
  const buttons = { fire: false, ads: false, jump: false, crouch: false, sprint: false };
  const state = {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    fire: false,
    ads: false,
    jump: false,
    crouch: false,
    sprint: false,
    touch: false,
    locked: false,
    sensitivity: 1,
  };
  let stick = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let touchId = null;
  let lastTX = 0;
  let lastTY = 0;

  function act(a) {
    actions.push(a);
  }

  function onKeyDown(e) {
    const k = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(k)) e.preventDefault();
    if (keys.has(k)) return;
    keys.add(k);
    if (k === 'KeyR') act('reload');
    if (k === 'KeyQ') act('lastWeapon');
    if (k === 'KeyE') act('lastWeapon');
    if (k === 'Space') act('jump');
    if (k === 'Tab') act('scoreboard');
    if (k === 'Escape') act('pause');
    if (k === 'KeyM') act('mute');
    if (k.startsWith('Digit')) {
      const n = Number(k.slice(5));
      if (n >= 1 && n <= 9) act('slot' + n);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    if (e.pointerType === 'touch') {
      touchId = e.pointerId;
      lastTX = e.clientX;
      lastTY = e.clientY;
      return;
    }
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    if (e.button === 0) mouse.fire = true;
    if (e.button === 2) mouse.ads = true;
    if (canvas.requestPointerLock) {
      try {
        const p = canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (err) {
        /* drag fallback stays active */
      }
    }
  }

  function onPointerUp(e) {
    if (e.pointerType === 'touch') {
      if (touchId === e.pointerId) touchId = null;
      return;
    }
    dragging = false;
    if (e.button === 0) mouse.fire = false;
    if (e.button === 2) mouse.ads = false;
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') {
      if (touchId !== e.pointerId) return;
      addLook((e.clientX - lastTX) * 1.9, (e.clientY - lastTY) * 1.9);
      lastTX = e.clientX;
      lastTY = e.clientY;
      return;
    }
    const locked = document.pointerLockElement === canvas;
    state.locked = locked;
    if (locked) {
      addLook(e.movementX || 0, e.movementY || 0);
    } else if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      addLook(dx * 1.6, dy * 1.6);
    }
  }

  function addLook(dx, dy) {
    state.look.dx += dx * 0.0022 * state.sensitivity;
    state.look.dy += dy * 0.0022 * state.sensitivity;
  }

  // Any pointer release, focus loss or tab switch drops every trigger. A touch that ends
  // off its button, or a mouse released outside the window, can never leave one held.
  function releaseAll() {
    mouse.fire = false;
    mouse.ads = false;
    buttons.fire = false;
    buttons.ads = false;
    buttons.jump = false;
    buttons.crouch = false;
    buttons.sprint = false;
    dragging = false;
    touchId = null;
    stick = { x: 0, y: 0 };
  }

  function onWheel(e) {
    e.preventDefault();
    act(e.deltaY > 0 ? 'nextWeapon' : 'prevWeapon');
  }

  function onContext(e) {
    e.preventDefault();
  }

  function onLockChange() {
    state.locked = document.pointerLockElement === canvas;
  }

  function onVisibility() {
    if (document.hidden) releaseAll();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', releaseAll);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContext);
  document.addEventListener('pointerlockchange', onLockChange);

  return {
    state,
    actions,
    drainActions() {
      const out = actions.slice();
      actions.length = 0;
      return out;
    },
    setStick(x, y) {
      stick.x = x;
      stick.y = y;
    },
    setButton(name, down) {
      if (name in buttons) buttons[name] = !!down;
    },
    releaseAll,
    setTouch(v) {
      state.touch = v;
    },
    // Called once per frame by the engine. Every value is derived fresh, never accumulated.
    sample() {
      const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      let mx = side + stick.x;
      let my = fwd + -stick.y;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      state.move.x = mx;
      state.move.y = my;
      state.fire = mouse.fire || buttons.fire;
      state.ads = mouse.ads || buttons.ads;
      state.crouch = keys.has('KeyC') || keys.has('ControlLeft') || buttons.crouch;
      state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || buttons.sprint;
      return state;
    },
    consumeLook() {
      const l = { dx: state.look.dx, dy: state.look.dy };
      state.look.dx = 0;
      state.look.dy = 0;
      return l;
    },
    unlock() {
      if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', releaseAll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContext);
      document.removeEventListener('pointerlockchange', onLockChange);
    },
  };
}
