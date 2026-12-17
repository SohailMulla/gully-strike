// Wire format shared by single player and (later) the online mode.
// Everything here is plain data: no THREE objects, no closures. That is the point.
// A Supabase Realtime channel can carry these objects as broadcast payloads unchanged.

export const PROTOCOL_VERSION = 1;

export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode(len = 5) {
  let out = '';
  for (let i = 0; i < len; i++) out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  return out;
}

export function normaliseRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function serialisePlayer(s) {
  return {
    id: s.id,
    name: s.name,
    map: s.map,
    hp: Math.round(s.hp),
    ap: Math.round(s.ap),
    weapon: s.weapon,
    x: round(s.pos.x),
    y: round(s.pos.y),
    z: round(s.pos.z),
    yaw: round(s.yaw),
    pitch: round(s.pitch),
    alive: !!s.alive,
    t: Math.round(s.t),
  };
}

export function serialiseShot(s) {
  return {
    id: s.id,
    weapon: s.weapon,
    ox: round(s.origin.x),
    oy: round(s.origin.y),
    oz: round(s.origin.z),
    dx: round(s.dir.x),
    dy: round(s.dir.y),
    dz: round(s.dir.z),
    t: Math.round(s.t),
  };
}

export function serialiseScore(s) {
  return { id: s.id, name: s.name, kills: s.kills | 0, deaths: s.deaths | 0 };
}

export function tickSnapshot(snapshot) {
  return { v: PROTOCOL_VERSION, ...snapshot };
}

function round(n) {
  return Math.round(n * 100) / 100;
}
