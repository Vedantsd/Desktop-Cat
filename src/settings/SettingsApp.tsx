import React, { useEffect, useState } from 'react';
import { CatSettings, CatStatusSnapshot, CoatId } from '../shared/types';
import {
  COAT_PALETTES,
  DEFAULT_SETTINGS,
  MOOD_LABELS,
  STATE_LABELS,
} from '../shared/constants';
import { CatSprite } from '../components/CatSprite';
import { createNeutralPose } from '../core/animation/pose';
import {
  preloadAllSprites,
  SPRITE_ANIMS,
} from '../core/animation/spriteConfig';

export const SettingsApp: React.FC = () => {
  const [settings, setSettings] = useState<CatSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<CatStatusSnapshot | null>(null);
  const [previewFrame, setPreviewFrame] = useState(0);
  const [previewPose] = useState(() => createNeutralPose());

  useEffect(() => {
    preloadAllSprites();
    const timer = window.setInterval(() => {
      setPreviewFrame((f) => (f + 1) % SPRITE_ANIMS.happy.frames.length);
    }, 340);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!window.desktopCat) return;
    window.desktopCat.getSettings().then(setSettings);
    window.desktopCat.getStatus().then((st) => st && setStatus(st));
    const u1 = window.desktopCat.onSettingsChanged(setSettings);
    const u2 = window.desktopCat.onStatusChanged(setStatus);
    return () => {
      u1();
      u2();
    };
  }, []);

  const update = (partial: Partial<CatSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    window.desktopCat?.updateSettings(partial);
  };

  const moodInfo = status ? MOOD_LABELS[status.mood] : MOOD_LABELS.happy;

  return (
    <div className="settings-shell">
      <header className="settings-header">
        <div className="cat-badge">
          <CatSprite
            state="pet_happy"
            pose={previewPose}
            coat={settings.coat}
            visualFacing={1}
            size={60}
            frameIndex={previewFrame}
            overrideAnim={SPRITE_ANIMS.happy}
          />
        </div>
        <div className="header-text">
          <h1>Desktop Cat</h1>
          <div className="mood-pill">
            <span>{moodInfo.emoji}</span>
            <span>
              {moodInfo.label} · {status ? STATE_LABELS[status.state] : 'Relaxing'}
            </span>
          </div>
        </div>
      </header>

      {status && (
        <section className="meters">
          <div className="meter">
            <span className="meter-label">Energy</span>
            <div className="meter-track">
              <div className="meter-fill energy" style={{ width: `${status.energy}%` }} />
            </div>
          </div>
          <div className="meter">
            <span className="meter-label">Happy</span>
            <div className="meter-track">
              <div className="meter-fill happy" style={{ width: `${status.happiness}%` }} />
            </div>
          </div>
          <div className="meter">
            <span className="meter-label">Full</span>
            <div className="meter-track">
              <div className="meter-fill full" style={{ width: `${status.hunger}%` }} />
            </div>
          </div>
        </section>
      )}

      <section className="quick-actions">
        <button onClick={() => window.desktopCat?.sendCommand({ type: 'pet' })}>Pet</button>
        <button onClick={() => window.desktopCat?.sendCommand({ type: 'play' })}>Play</button>
        <button onClick={() => window.desktopCat?.sendCommand({ type: 'feed' })}>Feed</button>
        <button onClick={() => window.desktopCat?.sendCommand({ type: 'funny' })}>Antic</button>
      </section>

      <section className="card">
        <div className="slider-row">
          <div className="slider-head">
            <label htmlFor="anim-speed">Animation speed</label>
            <span className="value">{settings.animationSpeed.toFixed(1)}×</span>
          </div>
          <input
            id="anim-speed"
            type="range"
            min={0.5}
            max={2.0}
            step={0.1}
            value={settings.animationSpeed}
            onChange={(e) => update({ animationSpeed: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-head">
            <label htmlFor="move-freq">Movement frequency</label>
            <span className="value">{settings.movementFrequency.toFixed(1)}×</span>
          </div>
          <input
            id="move-freq"
            type="range"
            min={0.2}
            max={2.0}
            step={0.1}
            value={settings.movementFrequency}
            onChange={(e) => update({ movementFrequency: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-head">
            <label htmlFor="cat-size">Cat size</label>
            <span className="value">{Math.round(settings.catSize * 100)}%</span>
          </div>
          <input
            id="cat-size"
            type="range"
            min={0.6}
            max={1.8}
            step={0.05}
            value={settings.catSize}
            onChange={(e) => update({ catSize: parseFloat(e.target.value) })}
          />
        </div>
      </section>

      <section className="card">
        <div className="coat-label">Coat color</div>
        <div className="coat-grid">
          {(Object.keys(COAT_PALETTES) as CoatId[]).map((id) => {
            const c = COAT_PALETTES[id];
            return (
              <button
                key={id}
                className={`coat-chip ${settings.coat === id ? 'active' : ''}`}
                onClick={() => update({ coat: id })}
                title={c.name}
              >
                <span className="swatch" style={{ background: c.body, borderColor: c.outline }} />
                <span>{c.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card toggles">
        <label className="toggle-row">
          <span>Sound effects</span>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => update({ soundEnabled: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Autonomous behaviour</span>
          <input
            type="checkbox"
            checked={settings.autonomousEnabled}
            onChange={(e) => update({ autonomousEnabled: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Follow cursor</span>
          <input
            type="checkbox"
            checked={settings.followCursor}
            onChange={(e) =>
              update({
                followCursor: e.target.checked,
                stopMoving: e.target.checked ? false : settings.stopMoving,
              })
            }
          />
        </label>
        <label className="toggle-row">
          <span>Stop moving</span>
          <input
            type="checkbox"
            checked={settings.stopMoving}
            onChange={(e) =>
              update({
                stopMoving: e.target.checked,
                followCursor: e.target.checked ? false : settings.followCursor,
              })
            }
          />
        </label>
        <label className="toggle-row">
          <span>Start with Windows</span>
          <input
            type="checkbox"
            checked={settings.startWithWindows}
            onChange={(e) => update({ startWithWindows: e.target.checked })}
          />
        </label>
      </section>

      <footer className="settings-footer">
        <span className="hint">Right-click your cat or tray icon for quick actions</span>
        <button className="quit-btn" onClick={() => window.desktopCat?.quitApp()}>
          Exit Cat
        </button>
      </footer>
    </div>
  );
};
