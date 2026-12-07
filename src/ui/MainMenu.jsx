import React, { useState } from 'react';
import * as E from '../sim/engine.js';
import { CHANGELOG, VERSION } from '../changelog.js';
import { fmtM, fmtN } from './util.js';

export function MainMenu({ g, canContinue, onContinue, onStart, stage, setStage, diff, setDiff, gov, setGov, elect, setElections }) {
  const [view, setView] = useState('home');
  return (
    <div className="mainmenu">
      <div className="mm-inner">
        <div className="mm-title"><h1>Idle Nation</h1><div className="muted">Lead Aurelia from a young republic to a world power.</div></div>
        {view === 'home' && (
          <div className="mm-list">
            {canContinue && (
              <button className="mm-btn primary" onClick={onContinue}>
                <b>Continue</b>
                <span>{E.dateStr(g)} · {E.GOVS[g.gov || 'republic'].name} · pop {fmtN(g.stats?.pop || 0)} · treasury {fmtM(g.treasury)}</span>
              </button>
            )}
            <button className={'mm-btn' + (canContinue ? '' : ' primary')} onClick={() => setView('new')}><b>New game</b><span>Choose government, difficulty and starting point</span></button>
            <button className="mm-btn" onClick={() => setView('log')}><b>Changelog</b><span>What changed in every version · latest {VERSION}</span></button>
          </div>
        )}
        {view === 'new' && (
          <div className="mm-panel">
            <h3>New game</h3>
            {canContinue && g.status === 'running' && <div className="small" style={{ color: 'var(--warn)' }}>Starting a new game replaces your current nation.</div>}
            <div className="sub">Government</div>
            <div className="btns" style={{ marginTop: 0 }}>{Object.keys(E.GOVS).map((k) => <button key={k} className={'btn sm ghost' + (gov === k ? ' on' : '')} onClick={() => setGov(k)}>{E.GOVS[k].icon} {E.GOVS[k].name}</button>)}</div>
            <div className="muted small">{E.GOVS[gov].blurb}</div>
            {gov === 'republic' && <label className="row small" style={{ marginTop: 6 }}><input type="checkbox" checked={elect} onChange={(e) => setElections(e.target.checked)} /> Elections on. Off: approval is only a statistic.</label>}
            <div className="sub">Starting point</div>
            <div className="btns" style={{ marginTop: 0 }}>{E.STAGES.map((d, i) => <button key={d.name} className={'btn sm ghost' + (stage === i ? ' on' : '')} onClick={() => setStage(i)}>{d.name}</button>)}</div>
            <div className="muted small">{E.STAGES[stage].blurb}</div>
            <div className="sub">Difficulty</div>
            <div className="btns" style={{ marginTop: 0 }}>{E.DIFFS.map((d, i) => <button key={d.name} className={'btn sm ghost' + (diff === i ? ' on' : '')} onClick={() => setDiff(i)}>{d.name}</button>)}</div>
            <div className="btns"><button className="btn" onClick={onStart}>Start</button><button className="btn ghost" onClick={() => setView('home')}>Back</button></div>
          </div>
        )}
        {view === 'log' && (
          <div className="mm-panel">
            <div className="row between"><h3>Changelog</h3><button className="btn sm ghost" onClick={() => setView('home')}>Back</button></div>
            <div className="mm-log">
              {CHANGELOG.map((c, i) => (
                <div key={c.v} className="mm-ver">
                  <div className="row between"><b>{c.v} · {c.title}</b>{i === 0 && <span className="pill">latest</span>}</div>
                  <ul>{c.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
