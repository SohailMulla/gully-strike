// Grid navigation for the bots. Cells are blocked by anything tall enough to stop a body,
// which is also the stuff they can hide behind.

const CELL = 0.8;

export function buildNav(map, radius = 0.45) {
  const [w, d] = map.size;
  const nx = Math.ceil(w / CELL);
  const nz = Math.ceil(d / CELL);
  const ox = -w / 2;
  const oz = -d / 2;
  const blocked = new Uint8Array(nx * nz);
  const solids = map.boxes.filter(
    (b) => !b.noCollide && !b.floor && !b.ceil && b.y < 1.7 && b.y + b.h > 0.4
  );
  for (const b of solids) {
    const x0 = Math.max(0, Math.floor((b.x - b.w / 2 - radius - ox) / CELL));
    const x1 = Math.min(nx - 1, Math.floor((b.x + b.w / 2 + radius - ox) / CELL));
    const z0 = Math.max(0, Math.floor((b.z - b.d / 2 - radius - oz) / CELL));
    const z1 = Math.min(nz - 1, Math.floor((b.z + b.d / 2 + radius - oz) / CELL));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) blocked[iz * nx + ix] = 1;
  }
  return { nx, nz, ox, oz, blocked, cell: CELL, w, d };
}

function cellOf(nav, x, z) {
  const ix = Math.floor((x - nav.ox) / nav.cell);
  const iz = Math.floor((z - nav.oz) / nav.cell);
  return [Math.max(0, Math.min(nav.nx - 1, ix)), Math.max(0, Math.min(nav.nz - 1, iz))];
}

function worldOf(nav, ix, iz) {
  return { x: nav.ox + (ix + 0.5) * nav.cell, z: nav.oz + (iz + 0.5) * nav.cell };
}

export function isFree(nav, x, z) {
  const [ix, iz] = cellOf(nav, x, z);
  return nav.blocked[iz * nav.nx + ix] === 0;
}

export function nearestFree(nav, x, z, maxRing = 12) {
  const [cx, cz] = cellOf(nav, x, z);
  if (!nav.blocked[cz * nav.nx + cx]) return worldOf(nav, cx, cz);
  for (let r = 1; r <= maxRing; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const ix = cx + dx;
        const iz = cz + dz;
        if (ix < 0 || iz < 0 || ix >= nav.nx || iz >= nav.nz) continue;
        if (!nav.blocked[iz * nav.nx + ix]) return worldOf(nav, ix, iz);
      }
    }
  }
  return null;
}

export function randomFreeCell(nav) {
  for (let i = 0; i < 400; i++) {
    const ix = Math.floor(Math.random() * nav.nx);
    const iz = Math.floor(Math.random() * nav.nz);
    if (!nav.blocked[iz * nav.nx + ix]) return worldOf(nav, ix, iz);
  }
  return { x: 0, z: 0 };
}

function gridClear(nav, ax, az, bx, bz) {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / (nav.cell * 0.5)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const [ix, iz] = cellOf(nav, x, z);
    if (nav.blocked[iz * nav.nx + ix]) return false;
  }
  return true;
}

// Binary heap keyed on f-score.
class Heap {
  constructor() {
    this.items = [];
  }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length && last) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() {
    return this.items.length;
  }
}

export function findPath(nav, sx, sz, tx, tz) {
  const start = nearestFree(nav, sx, sz, 4) || { x: sx, z: sz };
  const goal = nearestFree(nav, tx, tz, 8);
  if (!goal) return [];
  const [six, siz] = cellOf(nav, start.x, start.z);
  const [gix, giz] = cellOf(nav, goal.x, goal.z);
  if (six === gix && siz === giz) return [goal];

  const N = nav.nx * nav.nz;
  const g = new Float32Array(N).fill(Infinity);
  const f = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const si = siz * nav.nx + six;
  const gi = giz * nav.nx + gix;
  const h = (i) => {
    const x = i % nav.nx;
    const z = (i / nav.nx) | 0;
    const dx = Math.abs(x - gix);
    const dz = Math.abs(z - giz);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
  };
  g[si] = 0;
  f[si] = h(si);
  const open = new Heap();
  open.push({ i: si, f: f[si] });
  let guard = 0;
  while (open.size && guard++ < 9000) {
    const cur = open.pop();
    const ci = cur.i;
    if (closed[ci]) continue;
    closed[ci] = 1;
    if (ci === gi) break;
    const cx = ci % nav.nx;
    const cz = (ci / nav.nx) | 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx2 = cx + dx;
        const nz2 = cz + dz;
        if (nx2 < 0 || nz2 < 0 || nx2 >= nav.nx || nz2 >= nav.nz) continue;
        const ni = nz2 * nav.nx + nx2;
        if (nav.blocked[ni] || closed[ni]) continue;
        if (dx && dz) {
          if (nav.blocked[cz * nav.nx + nx2] || nav.blocked[nz2 * nav.nx + cx]) continue;
        }
        const cost = dx && dz ? Math.SQRT2 : 1;
        const ng = g[ci] + cost;
        if (ng < g[ni]) {
          g[ni] = ng;
          f[ni] = ng + h(ni);
          came[ni] = ci;
          open.push({ i: ni, f: f[ni] });
        }
      }
    }
  }
  if (came[gi] === -1 && gi !== si) return [];
  const cells = [];
  let walk = gi;
  let safety = 0;
  while (walk !== -1 && walk !== si && safety++ < 4000) {
    cells.push(walk);
    walk = came[walk];
  }
  cells.reverse();
  const pts = cells.map((i) => worldOf(nav, i % nav.nx, (i / nav.nx) | 0));

  // Smooth: drop any waypoint we can walk straight past.
  const out = [];
  let ax = sx;
  let az = sz;
  let idx = 0;
  while (idx < pts.length) {
    let far = idx;
    for (let j = pts.length - 1; j > idx; j--) {
      if (gridClear(nav, ax, az, pts[j].x, pts[j].z)) {
        far = j;
        break;
      }
    }
    out.push(pts[far]);
    ax = pts[far].x;
    az = pts[far].z;
    idx = far + 1;
  }
  return out;
}

export function hasStraightWalk(nav, ax, az, bx, bz) {
  return gridClear(nav, ax, az, bx, bz);
}
