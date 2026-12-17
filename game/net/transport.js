// The transport is the only part of the game that knows how state leaves this machine.
//
// Single player uses LocalTransport, which is a loopback: it accepts the same calls a
// network transport would and hands nothing back. Swapping in a Supabase Realtime
// transport means implementing this same interface:
//
//   connect()                -> open the channel for a room code
//   publishState(snapshot)   -> ~10 Hz, whole-player state, one row per player
//   publishShot(shot)        -> fire-and-forget event for tracers and hit sounds
//   onEvent(handler)         -> remote state, shots, joins, leaves
//   leave()                  -> close the channel
//
// On Supabase that maps to one channel per room (`room:<CODE>`), `broadcast` for shots,
// `presence` for who is in the room, and a `rooms` table holding {code, host, map,
// created_at, expires_at}. Nothing above this file changes.

export class LocalTransport {
  constructor({ roomCode = 'SOLO', playerId = 'local' } = {}) {
    this.kind = 'local';
    this.roomCode = roomCode;
    this.playerId = playerId;
    this.connected = false;
    this.handlers = [];
    this.sent = { state: 0, shot: 0 };
  }

  connect() {
    this.connected = true;
    return Promise.resolve({ roomCode: this.roomCode, players: [this.playerId] });
  }

  publishState() {
    this.sent.state++;
  }

  publishShot() {
    this.sent.shot++;
  }

  onEvent(handler) {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    };
  }

  leave() {
    this.connected = false;
    this.handlers = [];
  }
}

export function createTransport(kind = 'local', opts = {}) {
  if (kind === 'local') return new LocalTransport(opts);
  throw new Error(
    'Transport "' + kind + '" is not implemented yet. Online rooms need a realtime backend; ' +
      'GitHub Pages cannot run one. See game/net/transport.js for the interface.'
  );
}
