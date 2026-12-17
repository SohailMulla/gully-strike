import * as THREE from 'three';

// First-person gun models. Flat boxes on purpose: this is the poly look, and it
// renders in one extra pass with its own light so the gun never clips into a wall.

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts }));
  }
  return mats.get(key);
}

function bx(parent, x, y, z, w, h, d, color, rot) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  parent.add(m);
  return m;
}

function arms(g, x, y, z) {
  // right hand on the grip, left hand forward under the barrel
  bx(g, x + 0.045, y - 0.075, z + 0.055, 0.085, 0.10, 0.14, 0x6d5240, [0.35, 0, 0]);
  bx(g, x - 0.02, y - 0.055, z - 0.14, 0.08, 0.09, 0.15, 0x6d5240, [0.2, 0, 0]);
  bx(g, x + 0.05, y - 0.145, z + 0.15, 0.10, 0.14, 0.26, 0x3b4a5a, [0.5, 0, 0]);
  bx(g, x - 0.02, y - 0.13, z + 0.02, 0.09, 0.13, 0.24, 0x33404e, [0.35, 0, 0]);
}

function buildAK() {
  const g = new THREE.Group();
  const metal = 0x33373d;
  const wood = 0x7a4a25;
  const dark = 0x22262b;
  bx(g, 0, 0, -0.12, 0.075, 0.105, 0.44, metal);
  bx(g, 0, 0.062, -0.10, 0.05, 0.03, 0.32, dark);
  bx(g, 0, -0.012, -0.40, 0.032, 0.032, 0.26, metal);
  bx(g, 0, -0.01, -0.55, 0.05, 0.05, 0.07, dark);
  bx(g, 0, -0.055, -0.27, 0.058, 0.062, 0.22, wood);
  bx(g, 0, -0.062, -0.42, 0.045, 0.05, 0.10, wood);
  bx(g, 0, -0.14, -0.115, 0.055, 0.19, 0.085, 0x4b3524, [0.38, 0, 0]);
  bx(g, 0, -0.05, 0.12, 0.062, 0.095, 0.26, wood);
  bx(g, 0, 0.082, -0.36, 0.018, 0.06, 0.02, dark);
  bx(g, 0, 0.082, -0.02, 0.018, 0.05, 0.02, dark);
  arms(g, 0, 0, 0);
  return { group: g, muzzle: new THREE.Vector3(0, -0.01, -0.6) };
}

function buildM4() {
  const g = new THREE.Group();
  const black = 0x2b2f35;
  const grey = 0x3d444c;
  bx(g, 0, 0, -0.12, 0.07, 0.09, 0.40, black);
  bx(g, 0, 0.058, -0.13, 0.045, 0.035, 0.34, grey);
  bx(g, 0, 0.085, -0.16, 0.03, 0.03, 0.16, black);
  bx(g, 0, -0.005, -0.40, 0.028, 0.028, 0.30, grey);
  bx(g, 0, -0.005, -0.57, 0.038, 0.038, 0.06, black);
  bx(g, 0, -0.048, -0.30, 0.052, 0.055, 0.28, black);
  bx(g, 0, -0.115, -0.10, 0.05, 0.17, 0.075, 0x2a2e33, [0.18, 0, 0]);
  bx(g, 0, -0.04, 0.13, 0.058, 0.085, 0.22, black);
  arms(g, 0, 0, 0);
  return { group: g, muzzle: new THREE.Vector3(0, -0.005, -0.62) };
}

function buildSniper() {
  const g = new THREE.Group();
  const body = 0x2f3a3a;
  const black = 0x1e2427;
  const olive = 0x4d5b46;
  bx(g, 0, 0, -0.14, 0.07, 0.09, 0.46, body);
  bx(g, 0, -0.005, -0.52, 0.03, 0.03, 0.42, black);
  bx(g, 0, -0.005, -0.76, 0.042, 0.042, 0.09, black);
  bx(g, 0, 0.09, -0.18, 0.055, 0.055, 0.26, black); // scope tube
  bx(g, 0, 0.09, -0.32, 0.07, 0.07, 0.05, 0x11161a);
  bx(g, 0, 0.09, -0.04, 0.065, 0.065, 0.05, 0x11161a);
  bx(g, 0, 0.045, -0.20, 0.03, 0.04, 0.05, black);
  bx(g, 0, -0.055, -0.30, 0.05, 0.05, 0.26, olive);
  bx(g, 0, -0.11, -0.12, 0.05, 0.15, 0.07, 0x2a2e33, [0.25, 0, 0]);
  bx(g, 0, -0.04, 0.14, 0.06, 0.09, 0.26, olive);
  bx(g, 0, 0.06, -0.10, 0.02, 0.02, 0.03, 0x8899aa); // bolt
  arms(g, 0, 0, 0);
  return { group: g, muzzle: new THREE.Vector3(0, -0.005, -0.81) };
}

function buildDeagle() {
  const g = new THREE.Group();
  const steel = 0x4a5058;
  const black = 0x22262b;
  bx(g, 0, 0, -0.12, 0.058, 0.085, 0.30, steel);
  bx(g, 0, 0.045, -0.13, 0.05, 0.02, 0.28, black);
  bx(g, 0, -0.005, -0.30, 0.04, 0.04, 0.08, black);
  bx(g, 0, -0.115, 0.0, 0.05, 0.17, 0.09, 0x2b2f34, [0.22, 0, 0]);
  bx(g, 0, -0.055, 0.03, 0.045, 0.05, 0.10, 0x2b2f34);
  arms(g, 0.02, -0.02, 0.02);
  return { group: g, muzzle: new THREE.Vector3(0, -0.005, -0.35) };
}

function buildKnife() {
  const g = new THREE.Group();
  bx(g, 0, -0.02, -0.18, 0.028, 0.075, 0.26, 0xc8d2da);
  bx(g, 0, 0.02, -0.30, 0.02, 0.04, 0.06, 0xdfe8ef, [0, 0, 0.2]);
  bx(g, 0, -0.02, -0.02, 0.05, 0.11, 0.03, 0x5a5f66);
  bx(g, 0, -0.02, 0.09, 0.042, 0.055, 0.16, 0x2f2a26);
  arms(g, 0.0, -0.02, 0.10);
  return { group: g, muzzle: new THREE.Vector3(0, -0.02, -0.34) };
}

const BUILDERS = {
  ak47: buildAK,
  m4: buildM4,
  sniper: buildSniper,
  deagle: buildDeagle,
  knife: buildKnife,
};

const HIP = new THREE.Vector3(0.19, -0.135, -0.44);
const ADS = new THREE.Vector3(0, -0.075, -0.36);

export function createViewmodel() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.01, 6);
  const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x3a4048, 1.5);
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(0.6, 1.1, 0.9);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 0.6);
  rim.position.set(-1, 0.4, -0.6);
  scene.add(hemi, key, rim);

  const root = new THREE.Group();
  root.scale.setScalar(0.62);
  scene.add(root);

  const models = {};
  for (const id of Object.keys(BUILDERS)) {
    const built = BUILDERS[id]();
    built.group.visible = false;
    root.add(built.group);
    models[id] = built;
  }

  // muzzle flash: a soft additive sprite (always faces the camera) plus a short light
  const flashTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,226,150,0.9)');
    grad.addColorStop(0.6, 'rgba(255,170,60,0.35)');
    grad.addColorStop(1, 'rgba(255,140,30,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  })();
  const flashMat = new THREE.SpriteMaterial({
    map: flashTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const flash = new THREE.Sprite(flashMat);
  flash.scale.set(0.34, 0.34, 1);
  const flashLight = new THREE.PointLight(0xffd08a, 0, 2.2);
  root.add(flash, flashLight);

  let current = null;
  let currentId = null;
  let kick = 0;
  let reloadT = 0;
  let swingT = 0;
  let flashT = 0;
  let adsT = 0;
  let bobT = 0;
  let aspect = 1.6;

  function setWeapon(id) {
    if (currentId === id) return;
    currentId = id;
    current = models[id] || models.ak47;
    for (const k of Object.keys(models)) models[k].group.visible = k === currentId;
    reloadT = 0;
    swingT = 0;
  }

  return {
    scene,
    camera,
    setWeapon,
    get muzzleId() {
      return currentId;
    },
    setAspect(a) {
      aspect = a;
      camera.aspect = a;
      camera.updateProjectionMatrix();
    },
    fire(k) {
      kick = Math.min(1.6, kick + (k || 1));
      flashT = 0.09;
    },
    reload(dur) {
      reloadT = dur;
    },
    swing() {
      swingT = 0.32;
    },
    setScoped(scoped) {
      root.visible = !scoped;
    },
    update(dt, s) {
      if (!current) return;
      adsT += ((s.ads ? 1 : 0) - adsT) * Math.min(1, dt * 12);
      const narrow = Math.max(0.34, Math.min(1, aspect / 1.45));
      const portrait = aspect < 1;
      const hip = HIP.clone();
      hip.x *= narrow;
      if (portrait) {
        hip.x = 0.075;
        hip.y = -0.085;
        hip.z = -0.5;
      }
      const target = s.scoped ? ADS : hip.lerp(ADS, adsT);
      const moveAmt = s.moving ? (s.sprinting ? 1.6 : 1) : 0.18;
      bobT += dt * (s.moving ? (s.sprinting ? 12 : 8) : 2);
      const bobX = Math.sin(bobT) * 0.012 * moveAmt * (1 - adsT * 0.75);
      const bobY = Math.cos(bobT * 2) * 0.008 * moveAmt * (1 - adsT * 0.75);

      kick *= Math.max(0, 1 - dt * 9);
      const kickZ = kick * 0.055;
      const kickRot = kick * 0.22;

      reloadT = Math.max(0, reloadT - dt);
      swingT = Math.max(0, swingT - dt);

      const swingPhase = swingT > 0 ? Math.sin((1 - swingT / 0.32) * Math.PI) : 0;

      root.scale.setScalar(portrait ? 0.44 : 0.62);
      root.position.set(
        target.x + bobX - swingPhase * 0.16,
        target.y + bobY - swingPhase * 0.1,
        target.z + kickZ + swingPhase * 0.05
      );
      root.rotation.set(
        -kickRot + (reloadT > 0 ? -0.75 * Math.sin((reloadT / Math.max(reloadT, 0.001)) * 0.5) : 0) + swingPhase * -0.5,
        swingPhase * 0.7,
        swingPhase * 0.9 + (reloadT > 0 ? 0.35 : 0)
      );

      if (reloadT > 0) {
        const p = Math.sin(Math.min(1, 1 - reloadT / 2.5) * Math.PI);
        root.rotation.x -= p * 0.55;
        root.position.y -= p * 0.09;
      }

      flashT = Math.max(0, flashT - dt);
      const m = current.muzzle;
      flash.position.copy(m);
      flash.position.z -= 0.02;
      const f = flashT > 0 ? Math.min(1, flashT / 0.09) : 0;
      flashMat.opacity = f;
      flash.scale.setScalar(0.26 + f * 0.22);
      flashLight.position.copy(m);
      flashLight.intensity = f > 0 ? 1.6 : 0;
    },
  };
}
