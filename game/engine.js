import * as THREE from 'three';
import { WEAPONS } from './weapons';
import { mapById } from './maps';
import { createViewmodel } from './viewmodel';
import { createAudio } from './audio';
import { createInput } from './input';
import { DIFFICULTY, Bot } from './bots';
import { buildNav } from './nav';
import { createTransport } from './net/transport';
import { serialisePlayer, serialiseShot } from './net/protocol';

const UP = new THREE.Vector3(0, 1, 0);
const ROUND_SECONDS = 180;
const KILL_TARGET = 20;
const PR = 0.36;
const GRAVITY = 20;
const BOT_COUNT = 4;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function rayBox(o, d, b, maxT) {
  let tmin = 0;
  let tmax = maxT;
  if (Math.abs(d.x) < 1e-8) {
    if (o.x < b.minX || o.x > b.maxX) return -1;
  } else {
    let t1 = (b.minX - o.x) / d.x;
    let t2 = (b.maxX - o.x) / d.x;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.y) < 1e-8) {
    if (o.y < b.minY || o.y > b.maxY) return -1;
  } else {
    let t1 = (b.minY - o.y) / d.y;
    let t2 = (b.maxY - o.y) / d.y;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.z) < 1e-8) {
    if (o.z < b.minZ || o.z > b.maxZ) return -1;
  } else {
    let t1 = (b.minZ - o.z) / d.z;
    let t2 = (b.maxZ - o.z) / d.z;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}

export function createGame(opts) {
  const {
    canvas,
    mapId = 'godown',
    difficulty = 'normal',
    onHud = () => {},
    onEvent = () => {},
    onEnd = () => {},
    onPause = () => {},
    sensitivity = 1,
  } = opts;

  const map = mapById(mapId);
  const diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const audio = createAudio();
  const input = createInput(canvas);
  input.state.sensitivity = sensitivity;
  const vm = createViewmodel();
  const transport = createTransport('local', { roomCode: 'SOLO', playerId: 'you' });

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.autoClear = false;
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(map.sky);
  scene.fog = new THREE.Fog(map.fog.color, map.fog.near, map.fog.far);

  const hemi = new THREE.HemisphereLight(map.hemi.sky, map.hemi.ground, map.hemi.intensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(map.sun.color, map.sun.intensity);
  sun.position.set(map.sun.pos[0], map.sun.pos[1], map.sun.pos[2]);
  scene.add(sun);
  const amb = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(amb);
  for (const l of map.lights || []) {
    const pl = new THREE.PointLight(l.color, l.intensity, l.distance, 2);
    pl.position.set(l.pos[0], l.pos[1], l.pos[2]);
    scene.add(pl);
  }
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(-map.sun.pos[0], 20, -map.sun.pos[2]);
  scene.add(fill);

  // ---- static world -------------------------------------------------------
  const matCache = new Map();
  function matFor(color, glow) {
    const key = color + (glow ? 'g' : 'l');
    if (!matCache.has(key)) {
      matCache.set(
        key,
        glow
          ? new THREE.MeshBasicMaterial({ color })
          : new THREE.MeshLambertMaterial({ color, flatShading: true })
      );
    }
    return matCache.get(key);
  }

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  const colliders = [];
  for (const b of map.boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), matFor(b.color, b.glow));
    mesh.position.set(b.x, b.y + b.h / 2, b.z);
    worldGroup.add(mesh);
    if (!b.noCollide) {
      colliders.push({
        minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
        minY: b.y, maxY: b.y + b.h,
        minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
        floor: !!b.floor, ceil: !!b.ceil,
      });
    }
  }
  const sightBoxes = colliders.filter((c) => !c.floor && !c.ceil && c.minY < 2.5);

  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 400);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // ---- effects pools ------------------------------------------------------
  const tracers = [];
  const particles = [];
  {
    const tGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(
        tGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      tracers.push({ mesh: m, life: 0, max: 0.09 });
    }
    const pGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      particles.push({ mesh: m, life: 0, max: 1, vel: new THREE.Vector3() });
    }
  }

  function spawnTracer(a, b, color) {
    const t = tracers.find((x) => x.life <= 0) || tracers[0];
    const len = a.distanceTo(b);
    if (len < 0.12) return;
    t.mesh.visible = true;
    t.mesh.material.color.setHex(color);
    t.mesh.material.opacity = 0.8;
    t.mesh.position.copy(a).add(b).multiplyScalar(0.5);
    t.mesh.lookAt(b);
    t.mesh.scale.set(0.03, 0.03, len);
    t.life = 0.09;
    t.max = 0.09;
  }

  function burst(point, color, count, speed, size) {
    for (let i = 0; i < count; i++) {
      const p = particles.find((x) => x.life <= 0);
      if (!p) return;
      p.mesh.visible = true;
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 1;
      p.mesh.position.copy(point);
      const s = size * (0.6 + Math.random() * 0.8);
      p.mesh.scale.set(s, s, s);
      p.vel.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed);
      p.life = 0.35 + Math.random() * 0.3;
      p.max = p.life;
    }
  }

  function updateEffects(dt) {
    for (const t of tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / t.max) * 0.8;
      if (t.life <= 0) t.mesh.visible = false;
    }
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vel.y -= 12 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.max(0, p.life / p.max);
    }
  }

  // ---- state --------------------------------------------------------------
  const spawn = map.spawn;
  const player = {
    pos: new THREE.Vector3(spawn.x, 0.02, spawn.z),
    vel: new THREE.Vector3(),
    yaw: spawn.yaw || 0,
    pitch: 0,
    onGround: false,
    crouchT: 0,
    health: 100,
    armour: 50,
    alive: true,
    respawnAt: 0,
    deathT: 0,
    adsT: 0,
    scoped: false,
    lastDamageAt: -99,
    moving: false,
    sprinting: false,
    firing: false,
  };

  let slotIdx = 0;
  const ammo = {};
  const reserve = {};
  for (const w of WEAPONS) {
    ammo[w.id] = w.magSize;
    reserve[w.id] = w.reserve;
  }
  let nextShot = 0;
  let reloading = false;
  let reloadEnd = 0;
  let switchEnd = 0;
  let prevFire = false;
  let pendingJump = false;
  const recoil = { p: 0, y: 0 };
  let bloom = 0;
  let now = 0;
  let shake = 0;
  let shakeT = 0;
  let hudAcc = 0;
  let netAcc = 0;

  const state = {
    kills: 0,
    deaths: 0,
    timeLeft: ROUND_SECONDS,
    lastShotAt: -99,
    over: false,
  };
  const stats = { shots: 0, hits: 0 };
  const feed = [];

  const nav = buildNav(map);
  const bots = [];
  for (let i = 0; i < BOT_COUNT; i++) {
    const sp = map.botSpawns[i % map.botSpawns.length];
    const bot = new Bot({
      id: i,
      name: ['BUNTY', 'SAMEER', 'KAKA', 'AMAN'][i],
      diff,
      spawn: sp,
      scene,
      nav,
    });
    bot._los = (a, b) => los(a, b);
    bots.push(bot);
  }
  const botGroup = new THREE.Group();

  // ---- helpers ------------------------------------------------------------
  function los(a, b) {
    const ax = a.x;
    const az = a.z;
    const ay = (a.y === undefined ? 0 : a.y) + 1.35;
    const bx = b.x;
    const bz = b.z;
    const by = (b.y === undefined ? 0 : b.y) + 1.2;
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const dist = dir.length();
    if (dist < 0.2) return true;
    dir.multiplyScalar(1 / dist);
    const o = new THREE.Vector3(ax, ay, az);
    for (const c of sightBoxes) {
      if (rayBox(o, dir, c, dist - 0.15) > 0) return false;
    }
    return true;
  }

  function raycastWorld(o, d, maxT) {
    let best = -1;
    let bestBox = null;
    for (const c of colliders) {
      const t = rayBox(o, d, c, maxT);
      if (t > 0 && (best < 0 || t < best)) {
        best = t;
        bestBox = c;
      }
    }
    return best < 0 ? null : { t: best, box: bestBox };
  }

  function botBoxes(bot) {
    const x = bot.pos.x;
    const z = bot.pos.z;
    return [
      { part: 'head', mult: 1, minX: x - 0.17, maxX: x + 0.17, minY: 1.47, maxY: 1.82, minZ: z - 0.17, maxZ: z + 0.17 },
      { part: 'body', mult: 1, minX: x - 0.29, maxX: x + 0.29, minY: 0.82, maxY: 1.47, minZ: z - 0.21, maxZ: z + 0.21 },
      { part: 'legs', mult: 1, minX: x - 0.25, maxX: x + 0.25, minY: 0.0, maxY: 0.82, minZ: z - 0.19, maxZ: z + 0.19 },
    ];
  }

  function raycastBots(o, d, maxT) {
    let best = null;
    for (const bot of bots) {
      if (!bot.alive) continue;
      for (const box of botBoxes(bot)) {
        const t = rayBox(o, d, box, maxT);
        if (t > 0 && (!best || t < best.t)) best = { bot, part: box.part, t };
      }
    }
    return best;
  }

  function playerBoxes() {
    const h = 1.78 - player.crouchT * 0.45;
    const y = player.pos.y;
    return [
      { part: 'head', mult: 1.9, minX: player.pos.x - 0.18, maxX: player.pos.x + 0.18, minY: y + h - 0.3, maxY: y + h, minZ: player.pos.z - 0.18, maxZ: player.pos.z + 0.18 },
      { part: 'body', mult: 1, minX: player.pos.x - 0.3, maxX: player.pos.x + 0.3, minY: y + 0.7, maxY: y + h - 0.3, minZ: player.pos.z - 0.24, maxZ: player.pos.z + 0.24 },
      { part: 'legs', mult: 0.8, minX: player.pos.x - 0.28, maxX: player.pos.x + 0.28, minY: y, maxY: y + 0.7, minZ: player.pos.z - 0.22, maxZ: player.pos.z + 0.22 },
    ];
  }

  function raycastPlayer(o, d, maxT) {
    let best = null;
    for (const box of playerBoxes()) {
      const t = rayBox(o, d, box, maxT);
      if (t > 0 && (!best || t < best.t)) best = { part: box.part, mult: box.mult, t };
    }
    return best;
  }

  function aimDir(spread) {
    const yaw = player.yaw + recoil.y;
    const pitch = clamp(player.pitch + recoil.p, -1.5, 1.5);
    const fwd = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch)
    ).normalize();
    if (spread > 0) {
      const rightV = new THREE.Vector3().crossVectors(fwd, UP).normalize();
      const upV = new THREE.Vector3().crossVectors(rightV, fwd).normalize();
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spread;
      fwd.addScaledVector(rightV, Math.cos(a) * r).addScaledVector(upV, Math.sin(a) * r).normalize();
    }
    return fwd;
  }

  function falloff(w, dist) {
    const start = w.range * 0.35;
    if (dist <= start) return 1;
    const t = clamp((dist - start) / (w.range * 0.65), 0, 1);
    return 1 - t * w.falloff;
  }

  function addShake(v) {
    shake = Math.min(1.2, shake + v);
    shakeT = 0.12;
  }

  function pushFeed(text, good) {
    feed.unshift({ text, good, at: now });
    if (feed.length > 4) feed.pop();
    onEvent({ type: 'feed', feed: feed.slice() });
  }

  function projectPoint(v) {
    const p = v.clone().project(camera);
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    return { sx: (p.x * 0.5 + 0.5) * w, sy: (-p.y * 0.5 + 0.5) * h };
  }

  // ---- combat -------------------------------------------------------------
  function damageBot(bot, w, part, point, dist) {
    const mult = part === 'head' ? w.headMult : part === 'legs' ? w.legsMult : 1;
    const dmg = w.damage * mult * falloff(w, dist);
    stats.hits++;
    const died = bot.takeDamage(dmg);
    const head = part === 'head';
    if (head) audio.head();
    else audio.hit();
    const proj = projectPoint(point);
    onEvent({ type: 'hitmarker', head, kill: died, amount: Math.round(dmg), sx: proj.sx, sy: proj.sy });
    burst(point, 0xc0342b, head ? 8 : 5, 3.2, 1);
    if (died) {
      state.kills++;
      bot.die(now);
      audio.death();
      pushFeed('YOU  ▸  ' + bot.name, true);
      onEvent({ type: 'kill', name: bot.name });
    }
  }

  function damagePlayer(dmg, from, bot) {
    if (!player.alive) return;
    let d = dmg;
    if (player.armour > 0) {
      const absorbed = Math.min(player.armour, d * 0.62);
      player.armour -= absorbed;
      d -= absorbed;
    }
    player.health -= d;
    player.lastDamageAt = now;
    addShake(0.55);
    audio.hurt();
    const toX = from ? from.x - player.pos.x : 0;
    const toZ = from ? from.z - player.pos.z : 0;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    const lx = toX * rightX + toZ * rightZ;
    const lz = toX * fwdX + toZ * fwdZ;
    onEvent({ type: 'damage', dir: Math.atan2(lx, lz) });
    if (player.health <= 0) {
      player.health = 0;
      player.alive = false;
      player.deathT = 0;
      player.respawnAt = now + 3.5;
      state.deaths++;
      if (bot) bot.kills++;
      audio.death();
      pushFeed('YOU  ▸  DROPPED BY ' + (bot ? bot.name : '???'), false);
      onEvent({ type: 'death' });
    }
  }

  function botShoot(bot) {
    const origin = new THREE.Vector3(bot.pos.x, 1.35, bot.pos.z);
    const targetY = player.pos.y + 1.15 - player.crouchT * 0.35;
    const target = new THREE.Vector3(player.pos.x, targetY, player.pos.z);
    const dir = target.clone().sub(origin);
    const dist = dir.length();
    dir.multiplyScalar(1 / Math.max(0.001, dist));
    const err = bot.diff.accuracy * (1 + Math.min(1, dist / 45));
    const rightV = new THREE.Vector3().crossVectors(dir, UP).normalize();
    const upV = new THREE.Vector3().crossVectors(rightV, dir).normalize();
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * err;
    dir.addScaledVector(rightV, Math.cos(a) * r).addScaledVector(upV, Math.sin(a) * r).normalize();

    const wall = raycastWorld(origin, dir, 95);
    const limit = wall ? wall.t : 95;
    const hit = raycastPlayer(origin, dir, limit);
    const end = origin.clone().addScaledVector(dir, hit ? hit.t : limit);
    spawnTracer(origin.clone().addScaledVector(dir, 0.6), end, 0xff8a4c);
    audio.shot('carbine');
    state.lastShotAt = now;
    if (hit) damagePlayer(bot.diff.damage * hit.mult, bot.pos, bot);
  }

  function currentSpread(w, scoped) {
    const moveAmt = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 6);
    const base = scoped ? w.spreadAds : w.spreadHip;
    return base * (1 + moveAmt * w.moveSpread) + bloom;
  }

  function meleeAttack(w) {
    nextShot = now + 60 / w.rpm;
    vm.swing();
    audio.shot('knife');
    const origin = camera.position.clone();
    const fwd = aimDir(0);
    let best = null;
    for (const bot of bots) {
      if (!bot.alive) continue;
      const to = new THREE.Vector3(bot.pos.x, 1.15, bot.pos.z).sub(origin);
      const dist = to.length();
      if (dist > w.range) continue;
      const dot = to.normalize().dot(fwd);
      if (dot < 0.55) continue;
      if (!los({ x: player.pos.x, y: player.pos.y, z: player.pos.z }, { x: bot.pos.x, y: 0, z: bot.pos.z })) continue;
      if (!best || dist < best.dist) best = { bot, dist };
    }
    if (best) {
      const point = new THREE.Vector3(best.bot.pos.x, 1.2, best.bot.pos.z);
      stats.hits++;
      const died = best.bot.takeDamage(w.damage);
      audio.hit();
      const proj = projectPoint(point);
      onEvent({ type: 'hitmarker', head: false, kill: died, amount: w.damage, sx: proj.sx, sy: proj.sy });
      burst(point, 0xc0342b, 6, 2.6, 1);
      if (died) {
        state.kills++;
        best.bot.die(now);
        audio.death();
        pushFeed('YOU  ▸  ' + best.bot.name, true);
        onEvent({ type: 'kill', name: best.bot.name });
      }
    } else {
      burst(origin.clone().addScaledVector(fwd, 1.6), 0x8a8f96, 3, 1.2, 0.6);
    }
  }

  function tryFire(w) {
    if (reloading || switchEnd > now) return;
    if (now < nextShot) return;
    if (w.melee) {
      meleeAttack(w);
      return;
    }
    if (ammo[w.id] <= 0) {
      audio.empty();
      nextShot = now + 0.28;
      startReload();
      return;
    }
    ammo[w.id]--;
    stats.shots++;
    nextShot = now + 60 / w.rpm;
    const scoped = player.scoped;
    const spread = currentSpread(w, scoped);
    bloom = Math.min(w.bloomMax, bloom + w.bloom);
    recoil.p += w.recoil.v * (scoped ? 0.55 : 1);
    recoil.y += (Math.random() - 0.5) * 2 * w.recoil.h * (scoped ? 0.5 : 1);
    vm.fire(w.kick);
    audio.shot(w.sound);
    addShake(w.kick * 0.4);
    player.firing = true;

    const origin = camera.position.clone();
    const dir = aimDir(spread);
    const wall = raycastWorld(origin, dir, w.range * 1.8);
    const limit = wall ? wall.t : w.range * 1.8;
    const hit = raycastBots(origin, dir, limit);
    const endT = hit ? hit.t : limit;
    const end = origin.clone().addScaledVector(dir, endT);

    const rightV = new THREE.Vector3().crossVectors(dir, UP).normalize();
    const muzzle = origin.clone().addScaledVector(rightV, 0.16).addScaledVector(dir, 0.45);
    muzzle.y -= 0.1;
    spawnTracer(muzzle, end, w.id === 'sniper' ? 0x9fd8ff : 0xffd27a);

    if (hit) {
      damageBot(hit.bot, w, hit.part, end, hit.t);
    } else if (wall) {
      burst(end, 0xffcf7a, 3, 2.4, 0.6);
    }
    if (transport.connected) {
      transport.publishShot(serialiseShot({ id: 'you', weapon: w.id, origin, dir, t: Math.round(now * 1000) }));
    }
  }

  function startReload() {
    const w = WEAPONS[slotIdx];
    if (w.melee || reloading) return;
    if (ammo[w.id] >= w.magSize || reserve[w.id] <= 0) return;
    reloading = true;
    reloadEnd = now + w.reloadTime;
    vm.reload(w.reloadTime);
    audio.reload();
    onEvent({ type: 'reload' });
  }

  function finishReload() {
    const w = WEAPONS[slotIdx];
    const need = w.magSize - ammo[w.id];
    const give = Math.min(need, reserve[w.id]);
    ammo[w.id] += give;
    reserve[w.id] -= give;
    reloading = false;
  }

  function setSlot(n) {
    const idx = WEAPONS.findIndex((w) => w.slot === n);
    if (idx < 0 || idx === slotIdx) return;
    slotIdx = idx;
    reloading = false;
    switchEnd = now + 0.3;
    bloom = 0;
    vm.setWeapon(WEAPONS[idx].id);
    audio.ui();
    onEvent({ type: 'weapon', name: WEAPONS[idx].name });
    hudPush();
  }

  function cycleWeapon(dirn) {
    let n = WEAPONS[slotIdx].slot + dirn;
    if (n > WEAPONS.length) n = 1;
    if (n < 1) n = WEAPONS.length;
    setSlot(n);
  }

  // ---- movement -----------------------------------------------------------
  function collidesAny(x, y, z, h) {
    for (const c of colliders) {
      if (x + PR > c.minX && x - PR < c.maxX && z + PR > c.minZ && z - PR < c.maxZ && y + h > c.minY + 0.001 && y < c.maxY - 0.001) return true;
    }
    return false;
  }

  function tryStep(x, z, h) {
    let top = -Infinity;
    for (const c of colliders) {
      if (x + PR > c.minX && x - PR < c.maxX && z + PR > c.minZ && z - PR < c.maxZ && player.pos.y + h > c.minY + 0.001 && player.pos.y < c.maxY - 0.001) {
        top = Math.max(top, c.maxY);
      }
    }
    if (top === -Infinity) return true;
    if (top - player.pos.y > 0.62) return false;
    if (collidesAny(x, top + 0.02, z, h)) return false;
    player.pos.y = top + 0.02;
    player.pos.x = x;
    player.pos.z = z;
    return true;
  }

  function moveHorizontal(dx, dz, h) {
    if (dx) {
      const nx = player.pos.x + dx;
      if (!collidesAny(nx, player.pos.y, player.pos.z, h)) player.pos.x = nx;
      else if (!tryStep(nx, player.pos.z, h)) player.vel.x = 0;
    }
    if (dz) {
      const nz = player.pos.z + dz;
      if (!collidesAny(player.pos.x, player.pos.y, nz, h)) player.pos.z = nz;
      else if (!tryStep(player.pos.x, nz, h)) player.vel.z = 0;
    }
  }

  function updatePlayer(dt) {
    const look = input.consumeLook();
    player.yaw -= look.dx;
    player.pitch = clamp(player.pitch - look.dy, -1.42, 1.42);
    if (player.yaw > Math.PI) player.yaw -= Math.PI * 2;
    if (player.yaw < -Math.PI) player.yaw += Math.PI * 2;

    const s = input.state;
    const w = WEAPONS[slotIdx];
    player.crouchT += ((s.crouch ? 1 : 0) - player.crouchT) * Math.min(1, dt * 11);
    const h = 1.78 - player.crouchT * 0.45;

    if (!player.alive) {
      player.deathT += dt;
      player.vel.x *= 0.9;
      player.vel.z *= 0.9;
      player.vel.y -= GRAVITY * dt;
      player.pos.y += player.vel.y * dt;
      for (const c of colliders) {
        if (player.pos.x + PR > c.minX && player.pos.x - PR < c.maxX && player.pos.z + PR > c.minZ && player.pos.z - PR < c.maxZ && player.pos.y < c.maxY && player.pos.y + h > c.minY && player.pos.y > c.maxY - 0.4) {
          player.pos.y = c.maxY;
          player.vel.y = 0;
        }
      }
      player.moving = false;
      return;
    }

    let speed = 5.4 * w.moveMul;
    player.sprinting = s.sprint && s.move.y > 0.15 && !s.ads;
    if (player.sprinting) speed = 7.7 * w.moveMul;
    if (player.crouchT > 0.5) speed *= 0.52;
    if (player.adsT > 0.25) speed *= 0.55;

    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const wish = new THREE.Vector3().addScaledVector(fwd, s.move.y).addScaledVector(right, s.move.x);
    if (wish.lengthSq() > 1) wish.normalize();

    const accel = player.onGround ? 13 : 3.5;
    player.vel.x += (wish.x * speed - player.vel.x) * Math.min(1, dt * accel);
    player.vel.z += (wish.z * speed - player.vel.z) * Math.min(1, dt * accel);

    if (pendingJump && player.onGround) {
      player.vel.y = 6.7;
      player.onGround = false;
    }
    pendingJump = false;

    player.vel.y -= GRAVITY * dt;
    player.vel.y = Math.max(player.vel.y, -40);

    moveHorizontal(player.vel.x * dt, player.vel.z * dt, h);

    const prevY = player.pos.y;
    player.pos.y += player.vel.y * dt;
    player.onGround = false;
    for (const c of colliders) {
      if (player.pos.x + PR > c.minX && player.pos.x - PR < c.maxX && player.pos.z + PR > c.minZ && player.pos.z - PR < c.maxZ && player.pos.y + h > c.minY + 0.001 && player.pos.y < c.maxY - 0.001) {
        if (player.vel.y <= 0 && prevY >= c.maxY - 0.12) {
          player.pos.y = c.maxY;
          player.onGround = true;
          player.vel.y = 0;
        } else if (player.vel.y > 0) {
          player.pos.y = c.minY - h - 0.001;
          player.vel.y = 0;
        }
      }
    }
    if (player.pos.y < -6) {
      player.pos.set(spawn.x, 0.05, spawn.z);
      player.vel.set(0, 0, 0);
    }

    const planar = Math.hypot(player.vel.x, player.vel.z);
    player.moving = planar > 0.7;
    if (player.moving && player.onGround && now - state.lastStep > 0.34) {
      state.lastStep = now;
      if (planar > 3.4) audio.step();
    }

    // health trickles back after a while out of the fight
    if (player.alive && now - player.lastDamageAt > 6 && player.health < 100) {
      player.health = Math.min(100, player.health + dt * 9);
    }
  }

  function respawnPlayer() {
    let best = map.spawn;
    let bestD = -1;
    for (const sp of map.botSpawns) {
      let d = Infinity;
      for (const b of bots) {
        if (!b.alive) continue;
        d = Math.min(d, Math.hypot(b.pos.x - sp.x, b.pos.z - sp.z));
      }
      if (d > bestD) {
        bestD = d;
        best = sp;
      }
    }
    player.pos.set(best.x, 0.05, best.z);
    player.vel.set(0, 0, 0);
    player.health = 100;
    player.armour = 50;
    player.alive = true;
    player.deathT = 0;
    player.pitch = 0;
    for (const w of WEAPONS) {
      if (w.melee) continue;
      ammo[w.id] = w.magSize;
      reserve[w.id] = w.reserve;
    }
    reloading = false;
    audio.spawn();
    onEvent({ type: 'respawn' });
  }

  // ---- bots ---------------------------------------------------------------
  function updateBots(dt) {
    const ctx = {
      player,
      now,
      los,
      camera,
      botShoot,
      lastShotAt: state.lastShotAt,
    };
    for (const bot of bots) {
      bot.update(dt, ctx);
      if (!bot.alive && bot.deadT <= 0) {
        let best = map.botSpawns[0];
        let bestD = -1;
        for (const sp of map.botSpawns) {
          const d = Math.hypot(sp.x - player.pos.x, sp.z - player.pos.z);
          if (d > bestD) {
            bestD = d;
            best = sp;
          }
        }
        bot.respawn(best, now);
      }
    }
  }

  // ---- HUD ----------------------------------------------------------------
  function scoreboard() {
    const rows = [{ name: 'YOU', kills: state.kills, deaths: state.deaths, you: true }].concat(
      bots.map((b) => ({ name: b.name, kills: b.kills, deaths: b.deaths, you: false }))
    );
    return rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  }

  function hudData() {
    const w = WEAPONS[slotIdx];
    return {
      health: Math.max(0, Math.round(player.health)),
      armour: Math.max(0, Math.round(player.armour)),
      alive: player.alive,
      respawnIn: player.alive ? 0 : Math.max(0, player.respawnAt - now),
      weapon: w.name,
      weaponId: w.id,
      slot: w.slot,
      melee: !!w.melee,
      scoped: player.scoped,
      reloading,
      reloadFrac: reloading ? clamp(1 - (reloadEnd - now) / Math.max(0.01, w.reloadTime), 0, 1) : 0,
      ammo: ammo[w.id] === undefined ? 0 : ammo[w.id],
      reserve: reserve[w.id] === undefined ? 0 : reserve[w.id],
      magSize: w.magSize,
      weapons: WEAPONS.map((x) => ({
        slot: x.slot,
        id: x.id,
        name: x.name,
        ammo: ammo[x.id] === undefined ? 0 : ammo[x.id],
        active: x.id === w.id,
      })),
      timeLeft: Math.max(0, Math.ceil(state.timeLeft)),
      kills: state.kills,
      deaths: state.deaths,
      target: KILL_TARGET,
      accuracy: stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0,
      scores: scoreboard(),
      mapName: map.name,
      mapSub: map.sub,
      difficulty: diff.label,
      spread: clamp(currentSpread(w, player.scoped) / 0.09, 0.06, 1),
      feed: feed.slice(),
    };
  }

  function hudPush() {
    onHud(hudData());
  }

  // ---- loop ---------------------------------------------------------------
  let raf = 0;
  let last = 0;
  let running = false;
  let paused = false;

  function handleActions() {
    for (const a of input.drainActions()) {
      if (a === 'reload') startReload();
      else if (a === 'jump') pendingJump = true;
      else if (a === 'slot1') setSlot(1);
      else if (a === 'slot2') setSlot(2);
      else if (a === 'slot3') setSlot(3);
      else if (a === 'slot4') setSlot(4);
      else if (a === 'slot5') setSlot(5);
      else if (a === 'nextWeapon') cycleWeapon(1);
      else if (a === 'prevWeapon') cycleWeapon(-1);
      else if (a === 'lastWeapon') cycleWeapon(1);
      else if (a === 'pause') onPause();
      else if (a === 'mute') {
        audio.setMuted(!audio.isMuted());
        onEvent({ type: 'mute', muted: audio.isMuted() });
      } else if (a === 'scoreboard') onEvent({ type: 'scoreboard' });
    }
  }

  function update(dt) {
    now += dt;
    input.sample();
    handleActions();
    updatePlayer(dt);
    updateWeapon(dt);
    updateBots(dt);
    updateEffects(dt);
    updateRound(dt);
    updateCamera(dt);
    hudAcc += dt;
    if (hudAcc > 0.1) {
      hudAcc = 0;
      hudPush();
    }
    netAcc += dt;
    if (netAcc > 0.1) {
      netAcc = 0;
      transport.publishState(
        serialisePlayer({
          id: 'you',
          name: 'YOU',
          map: map.id,
          hp: player.health,
          ap: player.armour,
          weapon: WEAPONS[slotIdx].id,
          pos: player.pos,
          yaw: player.yaw,
          pitch: player.pitch,
          alive: player.alive,
          t: now * 1000,
        })
      );
    }
  }

  function updateWeapon(dt) {
    const w = WEAPONS[slotIdx];
    const s = input.state;
    const wantAds = s.ads && !reloading && switchEnd <= now && player.alive;
    const rate = dt / Math.max(0.06, w.adsTime);
    player.adsT = clamp(player.adsT + ((wantAds ? 1 : 0) - player.adsT) * Math.min(1, rate * 6), 0, 1);
    player.scoped = !!w.scope && player.adsT > 0.7;

    bloom = Math.max(0, bloom - dt * 0.1);
    const rec = Math.exp(-w.recoil.recover * dt);
    recoil.p *= rec;
    recoil.y *= rec;

    if (reloading && now >= reloadEnd) finishReload();

    const pressing = s.fire && player.alive && !paused;
    const fresh = pressing && !prevFire;
    prevFire = pressing;
    if (pressing && (w.auto || fresh)) tryFire(w);
    if (!pressing) player.firing = false;

    vm.update(dt, {
      ads: player.adsT > 0.55,
      scoped: player.scoped,
      moving: player.moving,
      sprinting: player.sprinting,
    });
    vm.setScoped(player.scoped);
  }

  function updateRound(dt) {
    if (state.over) return;
    state.timeLeft -= dt;
    if (!player.alive && now >= player.respawnAt) respawnPlayer();
    if (state.timeLeft <= 0 || state.kills >= KILL_TARGET) endRound();
  }

  function updateCamera(dt) {
    shakeT = Math.max(0, shakeT - dt);
    shake = Math.max(0, shake - dt * 4);
    const sh = shakeT > 0 ? shake : 0;
    const eye = 1.62 - player.crouchT * 0.48;
    const deathDrop = player.alive ? 0 : Math.min(1.1, player.deathT * 2.2);
    camera.position.set(
      player.pos.x + (Math.random() - 0.5) * sh * 0.05,
      player.pos.y + eye - deathDrop + (Math.random() - 0.5) * sh * 0.05,
      player.pos.z + (Math.random() - 0.5) * sh * 0.05
    );
    camera.rotation.set(
      clamp(player.pitch + recoil.p, -1.5, 1.5) + (player.alive ? 0 : -0.5 * Math.min(1, player.deathT)),
      player.yaw + recoil.y + (Math.random() - 0.5) * sh * 0.02,
      (player.alive ? 0 : 0.7 * Math.min(1, player.deathT)) + (Math.random() - 0.5) * sh * 0.03
    );
    const baseFov = camera.aspect < 1 ? 84 : 72;
    const adsFov = WEAPONS[slotIdx].adsFov * (baseFov / 72);
    const targetFov = baseFov - (baseFov - adsFov) * player.adsT;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();
    }
  }

  function render() {
    renderer.clear();
    renderer.render(scene, camera);
    if (!player.scoped) {
      renderer.clearDepth();
      renderer.render(vm.scene, vm.camera);
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    if (paused) {
      render();
      return;
    }
    update(dt);
    render();
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    vm.setAspect(w / Math.max(1, h));
  }

  function endRound() {
    if (state.over) return;
    state.over = true;
    paused = true;
    input.unlock();
    const acc = stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0;
    onEnd({
      kills: state.kills,
      deaths: state.deaths,
      accuracy: acc,
      scores: scoreboard(),
      mapName: map.name,
      difficulty: diff.label,
      target: KILL_TARGET,
      timeLeft: Math.max(0, Math.ceil(state.timeLeft)),
    });
  }

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  transport.connect();
  vm.setWeapon(WEAPONS[0].id);
  resize();
  hudPush();

  const api = {
    start() {
      if (running) return;
      running = true;
      paused = false;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    pause() {
      paused = true;
      input.unlock();
    },
    resume() {
      if (state.over) return;
      paused = false;
      last = 0;
      input.drainActions();
      audio.init();
    },
    isPaused() {
      return paused;
    },
    jump() {
      pendingJump = true;
    },
    reload() {
      startReload();
    },
    setSlot,
    cycleWeapon,
    setStick(x, y) {
      input.setStick(x, y);
    },
    setButton(name, down) {
      input.setButton(name, down);
    },
    setTouch(v) {
      input.setTouch(v);
    },
    setSensitivity(v) {
      input.state.sensitivity = v;
    },
    getHud: hudData,
    roomCode: transport.roomCode,
    transport,
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      input.dispose();
      transport.leave();
      for (const b of bots) b.dispose(scene);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material.dispose) o.material.dispose();
      });
      renderer.dispose();
    },
  };
  return api;
}
