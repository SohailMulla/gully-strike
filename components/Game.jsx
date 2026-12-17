'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createGame } from '../game/engine';
import Menu from './Menu';
import Hud from './Hud';
import TouchControls from './TouchControls';

export default function Game() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const phaseRef = useRef('menu');
  const idRef = useRef(0);

  const [phase, setPhase] = useState('menu');
  const [mapId, setMapId] = useState('godown');
  const [difficulty, setDifficulty] = useState('normal');
  const [primary, setPrimary] = useState('ak47');
  const [hud, setHud] = useState(null);
  const [result, setResult] = useState(null);
  const [feed, setFeed] = useState([]);
  const [hit, setHit] = useState(null);
  const [numbers, setNumbers] = useState([]);
  const [flash, setFlash] = useState(false);
  const [dmgDir, setDmgDir] = useState(null);
  const [showScore, setShowScore] = useState(false);
  const [touch, setTouch] = useState(false);
  const [sens, setSens] = useState(1);

  useEffect(() => {
    setTouch(typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
  }, []);

  const go = useCallback((p) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const handleEvent = useCallback((e) => {
    if (e.type === 'hitmarker') {
      setHit({ id: ++idRef.current, head: e.head, kill: e.kill });
      if (e.amount) {
        const id = ++idRef.current;
        setNumbers((n) => [...n.slice(-6), { id, amount: e.amount, sx: e.sx, sy: e.sy, head: e.head }]);
        setTimeout(() => setNumbers((n) => n.filter((x) => x.id !== id)), 720);
      }
    } else if (e.type === 'feed') {
      setFeed(e.feed);
    } else if (e.type === 'damage') {
      setFlash(true);
      setTimeout(() => setFlash(false), 90);
      const id = ++idRef.current;
      setDmgDir({ id, dir: e.dir || 0 });
      setTimeout(() => setDmgDir((d) => (d && d.id === id ? null : d)), 800);
    } else if (e.type === 'scoreboard') {
      setShowScore((s) => !s);
    }
  }, []);

  const startGame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (gameRef.current) {
      gameRef.current.dispose();
      gameRef.current = null;
    }
    const game = createGame({
      canvas,
      mapId,
      difficulty,
      primary,
      sensitivity: sens,
      onHud: setHud,
      onEvent: handleEvent,
      onEnd: (r) => {
        setResult(r);
        go('over');
      },
      onPause: () => {
        if (phaseRef.current !== 'playing') return;
        const g = gameRef.current;
        if (g) g.pause();
        go('paused');
      },
    });
    gameRef.current = game;
    game.setTouch(touch);
    game.start();
    setFeed([]);
    setNumbers([]);
    setResult(null);
    setShowScore(false);
    setHud(game.getHud());
    go('playing');
  }, [mapId, difficulty, primary, handleEvent, go, touch, sens]);

  const resume = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    g.resume();
    setShowScore(false);
    go('playing');
  }, [go]);

  const quit = useCallback(() => {
    if (gameRef.current) {
      gameRef.current.dispose();
      gameRef.current = null;
    }
    setHud(null);
    go('menu');
  }, [go]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Escape' && phaseRef.current === 'paused') {
        e.preventDefault();
        resume();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resume]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && phaseRef.current === 'playing') {
        const g = gameRef.current;
        if (g) g.pause();
        go('paused');
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [go]);

  useEffect(() => {
    return () => {
      if (gameRef.current) gameRef.current.dispose();
    };
  }, []);

  return (
    <div className="stage">
      <canvas id="game" ref={canvasRef} />

      {phase === 'playing' && (
        <>
          <Hud
            hud={hud}
            feed={feed}
            hit={hit}
            numbers={numbers}
            flash={flash}
            dmgDir={dmgDir}
            touch={touch}
            showScore={showScore}
            onSlot={(n) => gameRef.current && gameRef.current.setSlot(n)}
            onPause={() => {
              const g = gameRef.current;
              if (g) g.pause();
              go('paused');
            }}
          />
          {touch && <TouchControls gameRef={gameRef} onPause={() => {
            const g = gameRef.current;
            if (g) g.pause();
            go('paused');
          }} />}
        </>
      )}

      {phase === 'menu' && (
        <Menu
          mapId={mapId}
          setMapId={setMapId}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          primary={primary}
          setPrimary={setPrimary}
          onStart={startGame}
        />
      )}

      {phase === 'paused' && (
        <div className="overlay">
          <div className="panel">
            <h2>Paused</h2>
            <div className="muted">
              {hud ? hud.mapName + ' · ' + hud.difficulty + ' bots' : ''}
            </div>
            <div style={{ marginTop: 16 }}>
              <div className="section-label">Look sensitivity</div>
              <input
                type="range"
                min="0.4"
                max="2.4"
                step="0.1"
                value={sens}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setSens(v);
                  if (gameRef.current) gameRef.current.setSensitivity(v);
                }}
                style={{ width: '100%' }}
              />
            </div>
            <div className="row">
              <button className="btn primary" onClick={resume}>
                Resume
              </button>
              <button className="btn" onClick={startGame}>
                Restart
              </button>
              <button className="btn" onClick={quit}>
                Change map
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'over' && result && (
        <div className="overlay">
          <div className="panel">
            <h2>{result.kills >= result.target ? 'TARGET HIT' : 'ROUND OVER'}</h2>
            <div className="muted">
              {result.mapName} · {result.difficulty} bots
            </div>
            <div className="stats">
              <div className="stat">
                <div className="v">{result.kills}</div>
                <div className="k">kills</div>
              </div>
              <div className="stat">
                <div className="v">{result.deaths}</div>
                <div className="k">deaths</div>
              </div>
              <div className="stat">
                <div className="v">{result.accuracy}%</div>
                <div className="k">accuracy</div>
              </div>
            </div>
            <table className="sb">
              <thead>
                <tr>
                  <th>PLAYER</th>
                  <th>K</th>
                  <th>D</th>
                </tr>
              </thead>
              <tbody>
                {result.scores.map((s) => (
                  <tr key={s.name} className={s.you ? 'you' : ''}>
                    <td>{s.name}</td>
                    <td>{s.kills}</td>
                    <td>{s.deaths}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="row">
              <button className="btn primary" onClick={startGame}>
                Play again
              </button>
              <button className="btn" onClick={quit}>
                Change map
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
