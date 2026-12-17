import * as THREE from 'three';
import { findPath, nearestFree, randomFreeCell } from './nav';

// The bots are the actual opponent: they patrol, hear shots, hunt the last place they
// saw you, take cover when hurt, and shoot in bursts that get tighter with difficulty.

export const DIFFICULTY = {
  easy: {
    label: 'Easy',
    hp: 90, armour: 0, speed: 2.6, view: 26,
    reaction: 0.8, accuracy: 0.07, damage: 6,
    burst: 3, rest: 1.1, fireRate: 480, strafe: 0.35, coverAt: 35,
  },
  normal: {
    label: 'Normal',
    hp: 100, armour: 25, speed: 3.2, view: 32,
    reaction: 0.55, accuracy: 0.055, damage: 8,
    burst: 4, rest: 0.9, fireRate: 540, strafe: 0.65, coverAt: 45,
  },
  hard: {
    label: 'Hard',
    hp: 100, armour: 50, speed: 3.7, view: 40,
    reaction: 0.32, accuracy: 0.03, damage: 11,
    burst: 5, rest: 0.65, fireRate: 600, strafe: 0.9, coverAt: 55,
  },
};

function boxMesh(w, h, d, color) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color, flatShading: true })
  );
  return m;
}

function buildModel(color) {
  const g = new THREE.Group();
  const skin = 0x8a5f45;
  const dark = 0x23262b;

  const torso = boxMesh(0.46, 0.62, 0.28, color);
  torso.position.y = 1.16;
  const vest = boxMesh(0.5, 0.34, 0.32, 0x1d2126);
  vest.position.y = 1.24;
  const head = boxMesh(0.26, 0.28, 0.26, skin);
  head.position.y = 1.62;
  const helmet = boxMesh(0.3, 0.14, 0.3, 0x2c3138);
  helmet.position.y = 1.72;

  const armL = new THREE.Group();
  armL.position.set(-0.3, 1.4, 0);
  const armLm = boxMesh(0.14, 0.46, 0.14, color);
  armLm.position.y = -0.22;
  armL.add(armLm);

  const armR = new THREE.Group();
  armR.position.set(0.3, 1.4, 0);
  const armRm = boxMesh(0.14, 0.46, 0.14, color);
  armRm.position.y = -0.22;
  armR.add(armRm);

  const legL = new THREE.Group();
  legL.position.set(-0.13, 0.82, 0);
  const legLm = boxMesh(0.18, 0.8, 0.2, dark);
  legLm.position.y = -0.4;
  legL.add(legLm);

  const legR = new THREE.Group();
  legR.position.set(0.13, 0.82, 0);
  const legRm = boxMesh(0.18, 0.8, 0.2, dark);
  legRm.position.y = -0.4;
  legR.add(legRm);

  const gun = boxMesh(0.09, 0.12, 0.62, 0x2a2e33);
  gun.position.set(0.12, 1.28, -0.34);

  g.add(torso, vest, head, helmet, armL, armR, legL, legR, gun);

  // health bar
  const barBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.075),
    new THREE.MeshBasicMaterial({ color: 0x11151a, transparent: true, opacity: 0.75, depthWrite: false })
  );
  const barFg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x54e08a, depthWrite: false })
  );
  barFg.position.z = 0.001;
  const bar = new THREE.Group();
  bar.add(barBg, barFg);
  bar.position.y = 1.95;
  g.add(bar);

  return { group: g, head, torso, armL, armR, legL, legR, bar, barFg, gun };
}

const NAMES = ['BUNTY', 'SAMEER', 'KAKA', 'AMAN', 'RAJU', 'VICKY'];
const COLORS = [0x3f8fd8, 0xd0453f, 0x47a35d, 0x8a63c4, 0xd9a13a];

export class Bot {
  constructor({ id, name, diff, spawn, scene, nav }) {
    this.id = id;
    this.name = name;
    this.diff = diff;
    this.nav = nav;
    this.maxHealth = diff.hp;
    this.health = diff.hp;
    this.armour = diff.armour;
    this.alive = true;
    this.pos = { x: spawn.x, z: spawn.z };
    this.yaw = 0;
    this.kills = 0;
    this.deaths = 0;
    this.state = 'patrol';
    this.path = [];
    this.pathIdx = 0;
    this.nextRepath = 0;
    this.lastSeen = -99;
    this.lastSeenPos = null;
    this.alert = false;
    this.acquireUntil = 0;
    this.nextShot = 0;
    this.burst = 0;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.nextStrafe = 0;
    this.coverUntil = 0;
    this.walkPhase = 0;
    this.moving = false;
    this.deadT = 0;
    this.model = buildModel(COLORS[id % COLORS.length]);
    this.group = this.model.group;
    this.group.position.set(spawn.x, 0, spawn.z);
    scene.add(this.group);
  }

  respawn(spawn, now) {
    this.health = this.maxHealth;
    this.armour = this.diff.armour;
    this.alive = true;
    this.pos = { x: spawn.x, z: spawn.z };
    this.group.position.set(spawn.x, 0, spawn.z);
    this.group.rotation.set(0, 0, 0);
    this.group.visible = true;
    this.state = 'patrol';
    this.path = [];
    this.pathIdx = 0;
    this.alert = false;
    this.lastSeenPos = null;
    this.lastSeen = -99;
    this.nextRepath = now;
    this.burst = 0;
  }

  die(now) {
    this.alive = false;
    this.deaths++;
    this.deadT = 3.4;
    this.state = 'dead';
    this.health = 0;
    this.model.bar.visible = false;
  }

  takeDamage(dmg) {
    this.flashT = 0.09;
    let d = dmg;
    if (this.armour > 0) {
      const absorbed = Math.min(this.armour, d * 0.6);
      this.armour -= absorbed;
      d -= absorbed;
    }
    this.health -= d;
    this.alert = true;
    if (this.health <= 0) return true;
    return false;
  }

  setPath(target) {
    this.path = findPath(this.nav, this.pos.x, this.pos.z, target.x, target.z);
    this.pathIdx = 0;
  }

  followPath(dt, speed) {
    if (!this.path || this.pathIdx >= this.path.length) return false;
    const wp = this.path[this.pathIdx];
    const dx = wp.x - this.pos.x;
    const dz = wp.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) {
      this.pathIdx++;
      return this.pathIdx < this.path.length;
    }
    const step = Math.min(speed * dt, d);
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    this.moving = true;
    this.walkPhase += step * 2.4;
    const wantYaw = Math.atan2(-dx, -dz);
    this.yaw = turnToward(this.yaw, wantYaw, dt * 6);
    return true;
  }

  update(dt, ctx) {
    if (!this.alive) {
      this.deadT -= dt;
      const t = Math.max(0, 1 - this.deadT / 3.4);
      this.group.rotation.z = (Math.PI / 2) * Math.min(1, t * 2);
      this.group.position.y = -0.25 * Math.min(1, t * 2);
      return;
    }
    const p = ctx.player;
    const now = ctx.now;
    const dx = p.pos.x - this.pos.x;
    const dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const canSee = p.alive && dist < this.diff.view && ctx.los(this.pos, p.pos);

    if (canSee) {
      if (this.lastSeen < now - 1.2) this.acquireUntil = now + this.diff.reaction;
      this.lastSeen = now;
      this.lastSeenPos = { x: p.pos.x, z: p.pos.z };
      this.alert = true;
    } else if (ctx.lastShotAt > now - 0.6 && dist < 32) {
      this.alert = true;
      if (!this.lastSeenPos) this.lastSeenPos = { x: p.pos.x, z: p.pos.z };
    }

    this.moving = false;

    if (canSee && this.health < this.diff.coverAt && now > this.coverUntil) {
      // hurt: break line of sight, sit for a moment, then come back
      const spot = this.findCover(p.pos);
      if (spot) {
        this.setPath(spot);
        this.coverUntil = now + 3.2;
        this.state = 'cover';
      }
    } else if (this.state === 'cover' && now < this.coverUntil) {
      this.followPath(dt, this.diff.speed * 1.15);
    } else if (canSee) {
      this.state = 'engage';
      const want = Math.atan2(-dx, -dz);
      this.yaw = turnToward(this.yaw, want, dt * 7.5);
      const aimErr = Math.abs(angleDiff(this.yaw, want));
      const desired = 11;
      if (dist > 18 || aimErr > 0.5) {
        if (now > this.nextRepath) {
          this.setPath({ x: p.pos.x, z: p.pos.z });
          this.nextRepath = now + 0.9;
        }
        this.followPath(dt, this.diff.speed);
      } else if (dist < 6) {
        if (now > this.nextRepath) {
          const back = { x: this.pos.x - dx * 1.2, z: this.pos.z - dz * 1.2 };
          this.setPath(nearestFree(this.nav, back.x, back.z) || back);
          this.nextRepath = now + 0.8;
        }
        this.followPath(dt, this.diff.speed);
      } else {
        if (now > this.nextStrafe) {
          this.strafeDir = Math.random() < 0.5 ? -1 : 1;
          this.nextStrafe = now + 1.1 + Math.random() * 1.6;
        }
        const nx = -dz / (dist || 1);
        const nz = dx / (dist || 1);
        const step = this.diff.speed * 0.55 * this.diff.strafe * this.strafeDir * dt;
        const tx = this.pos.x + nx * step;
        const tz = this.pos.z + nz * step;
        if (nearestFree(this.nav, tx, tz, 1)) {
          this.pos.x = tx;
          this.pos.z = tz;
          this.moving = true;
          this.walkPhase += step * 2.4;
        }
      }
      this.tryShoot(now, dist, aimErr, ctx);
    } else if (this.alert && this.lastSeenPos && now - this.lastSeen < 7) {
      this.state = 'hunt';
      if (now > this.nextRepath || !this.path.length) {
        this.setPath(this.lastSeenPos);
        this.nextRepath = now + 1.0;
      }
      const still = this.followPath(dt, this.diff.speed * 1.05);
      if (!still) {
        this.alert = false;
        this.path = [];
      }
    } else {
      this.state = 'patrol';
      if (!this.path.length || this.pathIdx >= this.path.length) {
        const spot = randomFreeCell(this.nav);
        this.setPath(spot);
        this.nextRepath = now + 4;
      }
      this.followPath(dt, this.diff.speed * 0.75);
    }

    this.animate(dt, ctx);
  }

  findCover(threat) {
    const nav = this.nav;
    const here = { x: this.pos.x, z: this.pos.z };
    let best = null;
    let bestScore = -1e9;
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 9;
      const x = here.x + Math.cos(ang) * r;
      const z = here.z + Math.sin(ang) * r;
      const free = nearestFree(nav, x, z, 2);
      if (!free) continue;
      const blocked = !this.hasSight(free, threat);
      if (!blocked) continue;
      const score = -Math.hypot(free.x - here.x, free.z - here.z) * 0.2 + Math.random() * 2;
      if (score > bestScore) {
        bestScore = score;
        best = free;
      }
    }
    return best;
  }

  hasSight(a, b) {
    if (!this._los) return false;
    return this._los(a, b);
  }

  tryShoot(now, dist, aimErr, ctx) {
    if (now < this.acquireUntil) return;
    if (now < this.nextShot) return;
    if (aimErr > 0.16) return;
    if (dist > 42) return;
    if (this.burst <= 0) {
      this.burst = this.diff.burst;
      this.nextShot = now + this.diff.rest * (0.8 + Math.random() * 0.5);
      return;
    }
    this.burst--;
    this.nextShot = now + 60 / this.diff.fireRate;
    ctx.botShoot(this);
  }

  animate(dt, ctx) {
    const m = this.model;
    this.group.position.set(this.pos.x, this.group.position.y, this.pos.z);
    this.group.rotation.y = this.yaw;
    const swing = this.moving ? Math.sin(this.walkPhase) * 0.55 : 0;
    m.legL.rotation.x = swing;
    m.legR.rotation.x = -swing;
    const engaging = this.state === 'engage' || this.state === 'cover';
    m.armL.rotation.x = engaging ? -1.25 : -0.3 + swing * 0.2;
    m.armR.rotation.x = engaging ? -1.35 : -0.3 - swing * 0.2;
    m.gun.visible = true;
    m.gun.position.set(0.12, engaging ? 1.34 : 1.16, engaging ? -0.42 : -0.2);
    m.gun.rotation.x = engaging ? 0 : 0.6;
    const hp = Math.max(0, this.health / this.maxHealth);
    m.barFg.scale.x = Math.max(0.001, hp);
    m.barFg.position.x = -0.33 * (1 - hp);
    m.barFg.material.color.setHex(hp > 0.55 ? 0x54e08a : hp > 0.28 ? 0xf2c14e : 0xff4d5e);
    m.bar.quaternion.copy(ctx.camera.quaternion);
    if (this.flashT > 0) {
      this.flashT -= dt;
      const on = this.flashT > 0;
      m.torso.material.emissive.setHex(on ? 0x772222 : 0x000000);
      m.head.material.emissive.setHex(on ? 0x772222 : 0x000000);
    }
  }

  dispose(scene) {
    scene.remove(this.group);
  }
}

export function turnToward(current, target, maxStep) {
  const d = angleDiff(current, target);
  if (Math.abs(d) <= maxStep) return target;
  return current + Math.sign(d) * maxStep;
}

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function makeBots({ scene, nav, diff, spawns, playerSpawn }) {
  const bots = [];
  const count = 4;
  for (let i = 0; i < count; i++) {
    // spawn them away from the player so the round opens with a hunt, not an ambush
    const spawn = spawns[i % spawns.length];
    bots.push(new Bot({ id: i, name: NAMES[i % NAMES.length], diff, spawn, scene, nav }));
  }
  return bots;
}

export { NAMES };
