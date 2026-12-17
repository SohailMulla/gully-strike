'use client';

function fmt(t) {
  const s = Math.max(0, t | 0);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export default function Hud({ hud, feed, hit, numbers, flash, dmgDir, touch, showScore, onSlot, onPause }) {
  if (!hud) return null;
  const gap = 6 + hud.spread * 18;
  const low = hud.health <= 35;

  return (
    <div className={'hud' + (touch ? ' touch' : '')}>
      <div className="topbar">
        <div>
          <div className="map">{hud.mapName}</div>
          <div>{hud.difficulty} bots</div>
        </div>
        <div className="center">
          <div className={'timer' + (hud.timeLeft <= 30 ? ' low' : '')}>{fmt(hud.timeLeft)}</div>
        </div>
        <div className="score-pill">
          KILLS <b>{hud.kills}</b> / {hud.target}
          <div style={{ fontSize: 10, color: '#8b99ad' }}>DEATHS {hud.deaths}</div>
        </div>
      </div>

      <div className="vitals">
        <div className={'bar hp' + (low ? ' low' : '')}>
          <i style={{ width: Math.max(0, hud.health) + '%' }} />
        </div>
        <div className="bar ap">
          <i style={{ width: Math.max(0, Math.min(100, (hud.armour / 50) * 100)) + '%' }} />
        </div>
        <div className="nums">
          <span>
            HP <b>{hud.health}</b>
          </span>
          <span>
            AP <b>{hud.armour}</b>
          </span>
        </div>
      </div>

      <div className="feed">
        {feed.map((f, i) => (
          <div key={f.at + '-' + i} className={f.good ? 'good' : 'bad'}>
            {f.text}
          </div>
        ))}
      </div>

      {!hud.scoped && (
        <div className="crosshair" style={{ '--gap': gap + 'px' }}>
          <i className="t" />
          <i className="b" />
          <i className="l" />
          <i className="r" />
          <i className="dot" />
        </div>
      )}

      {hit && (
        <div
          key={hit.id}
          className={'hitmarker on' + (hit.head ? ' head' : '') + (hit.kill ? ' kill' : '')}
        >
          <i />
          <i />
        </div>
      )}

      {numbers.map((n) => (
        <div
          key={n.id}
          className={'dmgnum' + (n.head ? ' head' : '')}
          style={{ left: n.sx + 'px', top: n.sy + 'px' }}
        >
          {n.amount}
        </div>
      ))}

      <div className={'dmgflash' + (flash ? ' on' : '')} />

      {dmgDir && (
        <div
          key={dmgDir.id}
          className="hitdir"
          style={{ transform: 'translate(-50%,-50%) rotate(' + dmgDir.dir + 'rad)' }}
        >
          <i />
        </div>
      )}

      {hud.scoped && (
        <div className="scope">
          <div className="ring">
            <i />
            <i />
          </div>
        </div>
      )}

      <div className="ammo-box">
        <div className="wname">{hud.weapon}</div>
        <div className={'count' + (hud.ammo === 0 && !hud.melee ? ' empty' : '')}>
          {hud.melee ? '∞' : hud.ammo}
          {!hud.melee && <span> / {hud.reserve}</span>}
        </div>
        {hud.reloading && (
          <div className="reload-bar">
            <i style={{ width: Math.round(hud.reloadFrac * 100) + '%' }} />
          </div>
        )}
      </div>

      <div className="wstrip">
        {hud.weapons.map((w) => (
          <button
            key={w.id}
            className={'wchip' + (w.active ? ' on' : '')}
            onClick={() => onSlot(w.slot)}
          >
            <span>{w.slot}</span>
            <b>{w.name.split(' ')[0]}</b>
          </button>
        ))}
      </div>

      {!hud.alive && (
        <div className="dead-veil">
          <div>
            <div className="big">YOU ARE DOWN</div>
            <div className="small">
              respawning in {Math.max(0, Math.ceil(hud.respawnIn))}
            </div>
          </div>
        </div>
      )}

      {showScore && (
        <div className="overlay" style={{ pointerEvents: 'auto' }} onClick={onPause}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <h2>Scoreboard</h2>
            <div className="muted">
              {hud.mapName} · {hud.difficulty} · {fmt(hud.timeLeft)} left
            </div>
            <table className="sb">
              <thead>
                <tr>
                  <th>PLAYER</th>
                  <th>KILLS</th>
                  <th>DEATHS</th>
                </tr>
              </thead>
              <tbody>
                {hud.scores.map((s) => (
                  <tr key={s.name} className={s.you ? 'you' : ''}>
                    <td>{s.name}</td>
                    <td>{s.kills}</td>
                    <td>{s.deaths}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
