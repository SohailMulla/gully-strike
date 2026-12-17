// Two maps, two jobs. Godown No. 4 is tight and indoor: corners, doorways, knife range.
// Bypass Yard is open with long lanes: the sniper owns it if you can hold still.

const FLOOR_A = 0x4d545c;
const WALL_A = 0x4a5765;
const WALL_A2 = 0x54616f;
const PILLAR_A = 0x63707e;
const CRATE_A = 0x9c652f;
const CRATE_A2 = 0x6f4722;
const METAL_A = 0x6b7885;
const GLOW = 0xffe0a8;

const FLOOR_B = 0x4b4f52;
const WALL_B = 0x5a6068;
const CONTAINER = [0xb8452f, 0x2f6ea8, 0x3f7d4f, 0xb8873a, 0x6a4a8a];
const BARRIER = 0x9aa0a6;
const SHED = 0x8a8f96;

function box(x, z, w, d, h, color, y = 0, extra = {}) {
  return { x, z, w, d, h, color, y, ...extra };
}

function buildGodown() {
  const b = [];
  const W = 30;
  const D = 26;
  const WH = 5;
  b.push(box(0, 0, W, D, 0.5, FLOOR_A, -0.5, { floor: true }));
  b.push(box(0, 0, W, D, 0.5, 0x606b78, WH, { noCollide: false, ceil: true }));

  // outer shell
  b.push(box(0, -D / 2, W + 1.2, 0.7, WH, WALL_A));
  b.push(box(0, D / 2, W + 1.2, 0.7, WH, WALL_A));
  b.push(box(-W / 2, 0, 0.7, D + 1.2, WH, WALL_A));
  b.push(box(W / 2, 0, 0.7, D + 1.2, WH, WALL_A));

  // spine wall with two doorways
  b.push(box(-10.5, 0, 9, 0.6, 4.2, WALL_A2));
  b.push(box(0, 0, 6, 0.6, 4.2, WALL_A2));
  b.push(box(10.5, 0, 9, 0.6, 4.2, WALL_A2));

  // pillars
  for (const px of [-9, -3, 3, 9]) {
    for (const pz of [-7.5, 7.5]) b.push(box(px, pz, 0.9, 0.9, WH, PILLAR_A));
  }

  // tube lights in the ceiling
  for (const lz of [-8, -2.5, 3, 9]) {
    for (const lx of [-7, 7]) b.push(box(lx, lz, 3.2, 0.35, 0.16, GLOW, 4.7, { glow: true, noCollide: true }));
  }

  // north room: office / counter
  b.push(box(-8.5, -9.6, 6, 1.3, 1.15, METAL_A));
  b.push(box(-8.5, -9.6, 6.3, 1.6, 0.12, 0x8d99a6, 1.15, { noCollide: true }));
  b.push(box(-13.4, -11.4, 1.8, 1.8, 2.6, METAL_A));
  b.push(box(-2.6, -11.6, 3.4, 1.1, 2.4, 0x4c5866));
  b.push(box(2.2, -10.6, 1.2, 1.2, 1.2, CRATE_A));
  b.push(box(2.2, -10.6, 1.2, 1.2, 1.2, CRATE_A2, 1.2));
  b.push(box(5.6, -11.8, 2.4, 1.2, 2.2, METAL_A));

  // storage side: shelves along the wall
  for (let i = 0; i < 4; i++) {
    b.push(box(-13.2, -6 + i * 5.2, 1.6, 4.2, 2.6, 0x6b6f74));
    b.push(box(-13.2, -6 + i * 5.2, 1.9, 4.5, 0.1, 0x8d9298, 1.25, { noCollide: true }));
    b.push(box(-13.2, -6 + i * 5.2, 1.9, 4.5, 0.1, 0x8d9298, 2.55, { noCollide: true }));
  }

  // crate cluster mid-south
  b.push(box(-4.5, 6.5, 1.6, 1.6, 1.6, CRATE_A));
  b.push(box(-4.5, 8.3, 1.4, 1.4, 1.4, CRATE_A2));
  b.push(box(-2.6, 7.2, 1.3, 1.3, 1.3, CRATE_A));
  b.push(box(4.8, 5.4, 1.8, 1.8, 1.8, CRATE_A2));
  b.push(box(6.8, 5.4, 1.4, 1.4, 1.4, CRATE_A));
  b.push(box(9.5, 9.6, 3.2, 2.2, 2.2, 0x5f6b78));

  // a parked tempo / truck in the south room
  b.push(box(7.5, 2.9, 3.0, 6.0, 2.3, 0x2b6fa8));
  b.push(box(7.5, 2.9, 3.2, 2.2, 1.4, 0x8fb7d6, 2.3, { noCollide: true }));

  // middle clutter: handcart, sacks, tyres, a scooter
  b.push(box(-6.2, 2.4, 1.6, 2.6, 1.0, 0x7d8894));
  b.push(box(-6.2, 2.4, 1.7, 2.7, 0.12, 0x9aa5b1, 1.0, { noCollide: true }));
  b.push(box(-1.2, 3.6, 1.1, 1.1, 0.9, 0xb0a58e));
  b.push(box(-1.2, 4.5, 1.0, 1.0, 0.8, 0xc0b49a));
  b.push(box(2.4, -3.4, 2.6, 1.0, 0.9, 0x7d8894));
  b.push(box(2.4, -3.4, 2.7, 1.1, 0.1, 0x9aa5b1, 0.9, { noCollide: true }));
  b.push(box(-9.4, 3.2, 0.9, 0.9, 0.9, 0x2b2f34));
  b.push(box(-9.4, 3.2, 0.95, 0.95, 0.25, 0x3a4048, 0.9, { noCollide: true }));
  b.push(box(-8.2, 3.2, 0.9, 0.9, 0.9, 0x2b2f34));
  b.push(box(11.6, -4.6, 1.0, 2.2, 1.1, 0x8f3b2e));
  b.push(box(11.6, -4.6, 1.05, 2.3, 0.15, 0xa94a39, 1.1, { noCollide: true }));

  // shutter on the east wall
  b.push(box(14.6, 6.5, 0.35, 6.4, 3.6, 0x8f8a7a, 0.4, { noCollide: true }));

  return {
    id: 'godown',
    name: 'Godown No. 4',
    sub: 'Indoor · tight · knife and shotgun range',
    size: [W, D],
    sky: 0x0a0e14,
    fog: { color: 0x0a0e14, near: 12, far: 46 },
    hemi: { sky: 0xa8bed6, ground: 0x39404a, intensity: 2.3 },
    sun: { color: 0xffe6c4, intensity: 1.5, pos: [6, 14, 4] },
    lights: [
      { pos: [-7, 4.3, -8], color: 0xffd7a0, intensity: 26, distance: 20 },
      { pos: [7, 4.3, -8], color: 0xffd7a0, intensity: 26, distance: 20 },
      { pos: [-7, 4.3, 7], color: 0xffc98a, intensity: 26, distance: 20 },
      { pos: [7, 4.3, 7], color: 0xffc98a, intensity: 26, distance: 20 },
    ],
    spawn: { x: 0, z: 10.5, yaw: 0 },
    botSpawns: [
      { x: -11, z: -10 },
      { x: 10, z: -10.5 },
      { x: -11, z: 10 },
      { x: 11, z: 10.5 },
      { x: 0, z: -9 },
    ],
    boxes: b,
  };
}

function buildYard() {
  const b = [];
  const W = 70;
  const D = 70;
  b.push(box(0, 0, W, D, 0.5, FLOOR_B, -0.5, { floor: true }));

  // perimeter
  b.push(box(0, -D / 2, W + 2, 1.2, 6, WALL_B));
  b.push(box(0, D / 2, W + 2, 1.2, 6, WALL_B));
  b.push(box(-W / 2, 0, 1.2, D + 2, 6, WALL_B));
  b.push(box(W / 2, 0, 1.2, D + 2, 6, WALL_B));

  // containers, arranged so the middle is a long lane and the sides are short lanes
  const containers = [
    [-22, -18, 12, 2.6, 0], [-22, -14.6, 12, 2.6, 1], [-22, -11.2, 6, 2.6, 2],
    [20, -20, 2.6, 12, 3], [16.6, -20, 2.6, 12, 0], [13.2, -24, 2.6, 7, 1],
    [-20, 18, 12, 2.6, 2], [-24, 21.6, 2.6, 9, 4],
    [18, 16, 12, 2.6, 1], [21.4, 12, 2.6, 8, 3],
    [-6, -26, 8, 2.6, 4], [4, 24, 9, 2.6, 0],
    [-8, 4, 2.6, 9, 3], [7, -6, 2.6, 9, 2],
  ];
  containers.forEach(([x, z, w, d, ci], i) => {
    const rot = i % 3 === 0;
    b.push(box(x, z, rot ? d : w, rot ? w : d, 2.6, CONTAINER[ci % CONTAINER.length]));
  });

  // jersey barriers for mid-range cover
  const barriers = [
    [-12, -6], [-8, -6], [10, 2], [14, 2], [0, 12], [-3, 12], [-14, 8], [6, -14],
    [22, 6], [-24, -4], [2, -18], [-2, 20],
  ];
  barriers.forEach(([x, z], i) => {
    const wide = i % 2 === 0;
    b.push(box(x, z, wide ? 3.2 : 1.0, wide ? 1.0 : 3.2, 1.15, BARRIER));
  });

  // shed with two openings
  b.push(box(-18, 4, 12, 0.6, 4, SHED));
  b.push(box(-24, 10, 0.6, 12, 4, SHED));
  b.push(box(-12, 10, 0.6, 12, 4, SHED));
  b.push(box(-18, 16, 12.6, 0.6, 4, SHED));
  b.push(box(-18, 10, 12.6, 12.6, 0.4, 0x3d434a, 4, { noCollide: true }));
  b.push(box(-18, 4, 4.0, 0.9, 3.0, 0x4a5058));
  b.push(box(-14.6, 4, 1.2, 0.9, 3.0, 0x4a5058));

  // watchtower on the far side (solid base, visual top)
  b.push(box(24, -6, 2.0, 2.0, 5.2, 0x6f757c));
  b.push(box(24, -6, 4.2, 4.2, 0.4, 0x8a9098, 5.2, { noCollide: true }));

  // stacked crates and a parked tanker
  b.push(box(-4, -8, 2.0, 2.0, 1.6, CRATE_A));
  b.push(box(-4, -8, 1.6, 1.6, 1.2, CRATE_A2, 1.6, { noCollide: true }));
  b.push(box(12, 22, 3.0, 8.0, 2.8, 0x9aa3ab));
  b.push(box(12, 22, 3.2, 3.0, 1.4, 0xcfd6dc, 2.8, { noCollide: true }));

  // skyline outside the fence, no collision
  for (let i = 0; i < 10; i++) {
    const x = -34 + i * 7.6;
    b.push(box(x, -41 - (i % 3) * 3, 6.4, 6.4, 10 + (i % 4) * 5, 0x3b424b, 0, { noCollide: true }));
    b.push(box(x + 3, 41 + (i % 2) * 4, 6.4, 6.4, 9 + (i % 3) * 6, 0x353c45, 0, { noCollide: true }));
  }

  return {
    id: 'yard',
    name: 'Bypass Yard',
    sub: 'Open · long lanes · sniper country',
    size: [W, D],
    sky: 0x9fb7cf,
    fog: { color: 0xa8bdd0, near: 45, far: 135 },
    hemi: { sky: 0xd6e8fa, ground: 0x6d7176, intensity: 2.7 },
    sun: { color: 0xfff1d6, intensity: 2.4, pos: [-30, 42, 18] },
    lights: [
      { pos: [0, 9, 0], color: 0xfff0d0, intensity: 40, distance: 55 },
    ],
    spawn: { x: -6, z: 31, yaw: 0 },
    botSpawns: [
      { x: -18, z: -20 },
      { x: 18, z: -22 },
      { x: -22, z: 18 },
      { x: 20, z: 20 },
      { x: 0, z: -26 },
    ],
    boxes: b,
  };
}

export const MAPS = [buildGodown(), buildYard()];

export function mapById(id) {
  return MAPS.find((m) => m.id === id) || MAPS[0];
}
