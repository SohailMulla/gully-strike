'use client';
import { MAPS } from '../game/maps';
import { WEAPONS } from '../game/weapons';

const DIFFS = [
  { id: 'easy', label: 'Easy', note: 'Bots miss a lot' },
  { id: 'normal', label: 'Normal', note: 'They hunt you' },
  { id: 'hard', label: 'Hard', note: 'They flank and headshot' },
];

const GUNS = WEAPONS.filter((w) => !w.melee);
const KNIFE = WEAPONS.find((w) => w.melee);

export default function Menu({ mapId, setMapId, difficulty, setDifficulty, primary, setPrimary, onStart }) {
  return (
    <div className="menu">
      <div className="menu-inner">
        <div className="brand">
          <h1>GULLY STRIKE</h1>
          <span className="tag">ULHASNAGAR</span>
        </div>
        <p className="sub">
          A browser 3D shooter. Five weapons that each play differently, two maps, and four bots
          that hunt you. Pick the fight that suits your gun.
        </p>

        <div className="section-label">Pick a map</div>
        <div className="maps">
          {MAPS.map((m) => (
            <button
              key={m.id}
              className={'map-card' + (m.id === mapId ? ' on' : '')}
              onClick={() => setMapId(m.id)}
            >
              <div className="mc-name">{m.name}</div>
              <div className="mc-sub">{m.sub}</div>
              <div className="mc-art">
                <i style={{ left: '8%', bottom: 0, width: 26, height: 34 }} />
                <i style={{ left: '34%', bottom: 0, width: 14, height: 20 }} />
                <i style={{ left: '54%', bottom: 0, width: 34, height: 46 }} />
                <i style={{ left: '84%', bottom: 0, width: 10, height: 26 }} />
              </div>
            </button>
          ))}
        </div>

        <div className="section-label">Bot difficulty</div>
        <div className="diffs">
          {DIFFS.map((d) => (
            <button
              key={d.id}
              className={'chip' + (d.id === difficulty ? ' on' : '')}
              onClick={() => setDifficulty(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="section-label">Pick your gun · you carry this and the knife</div>
        <div className="guns">
          {GUNS.map((w) => (
            <button
              key={w.id}
              className={'gun-card' + (w.id === primary ? ' on' : '')}
              onClick={() => setPrimary(w.id)}
            >
              <div className="gc-top">
                <span className="gc-name">{w.name}</span>
                <span className="gc-key">{w.damage} dmg</span>
              </div>
              <div className="gc-stats">
                <span>{w.rpm} rpm</span>
                <span>{w.damage} dmg</span>
                <span>{w.range} m</span>
                <span>unlimited ammo</span>
              </div>
              <div className="gc-blurb">{w.blurb}</div>
            </button>
          ))}
        </div>
        <div className="knife-note">
          <b>{KNIFE.name}</b> comes with you either way. Fastest move speed, two swings, no ammo to
          run out of.
        </div>

        <div className="cta">
          <button className="btn primary" onClick={onStart}>
            Enter the map
          </button>
        </div>

        <div className="hint" style={{ textAlign: 'left', marginTop: 16 }}>
          Desktop: <kbd>WASD</kbd> move · <kbd>mouse</kbd> look · <kbd>click</kbd> fire ·{' '}
          <kbd>right click</kbd> aim · <kbd>R</kbd> reload · <kbd>1-5</kbd> weapons ·{' '}
          <kbd>Shift</kbd> sprint · <kbd>Space</kbd> jump · <kbd>Tab</kbd> scores · <kbd>Esc</kbd> pause
          <br />
          Phone: left stick moves, drag the right side to look, buttons fire, reload, aim and jump.
        </div>

        <p className="note">
          <b>Invite-code rooms are not in this build.</b> Shooting each other needs a realtime
          server, and GitHub Pages only serves static files. The netcode layer is in the project
          (<code>game/net/</code>) and a Supabase Realtime transport drops straight into it, but the
          online mode is not pretending to work here.
        </p>
      </div>
    </div>
  );
}
