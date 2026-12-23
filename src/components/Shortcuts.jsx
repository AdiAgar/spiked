import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { api } from '../api.js';

const ROWS = [
  { name: 'toggle', label: 'Show / hide Spiked' },
  { name: 'display', label: 'Move the desk to the monitor your mouse is on', hint: 'only for 2+ monitors' },
];

const MOD_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'OS']);

// KeyboardEvent -> Electron accelerator, or null if it isn't a usable combo yet
function toAccelerator(e) {
  if (MOD_KEYS.has(e.key)) return null;
  let key = null;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) key = e.code;
  else {
    const map = {
      Space: 'Space', Enter: 'Enter', Tab: 'Tab', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete',
      Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`',
    };
    key = map[e.code] || null;
  }
  if (!key) return null;
  const mods = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  const fkey = /^F\d+$/.test(key);
  // a plain letter (or shift+letter) would fire while typing anywhere
  if (!fkey && !mods.some((m) => m !== 'Shift')) return undefined;
  return [...mods, key].join('+');
}

const isMac = api.platform === 'darwin';

function keyLabel(k) {
  if (k === 'Super') return isMac ? 'Cmd' : 'Win';
  if (k === 'Alt') return isMac ? 'Opt' : 'Alt';
  return k;
}

function Keys({ accel }) {
  if (!accel) return <span className="keys keys--off">off</span>;
  return <span className="keys">{accel.split('+').map((k) => <kbd key={k}>{keyLabel(k)}</kbd>)}</span>;
}

export default function Shortcuts({ anchor, onClose }) {
  const [info, setInfo] = useState(null);
  const [recording, setRecording] = useState(null);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => { api.getShortcuts().then(setInfo); }, []);

  useEffect(() => {
    if (!recording) return undefined;
    api.pauseShortcuts(true);
    const onKey = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') { setRecording(null); return; }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        const res = await api.setShortcut(recording, '');
        if (res.info) setInfo(res.info);
        setRecording(null);
        return;
      }
      const accel = toAccelerator(e);
      if (accel === null) return; // waiting for the main key
      if (accel === undefined) { setMsg(isMac ? 'Use Ctrl, Option or Cmd together with a key.' : 'Use Ctrl, Alt or Win together with a key.'); return; }
      const res = await api.setShortcut(recording, accel);
      if (res.info) setInfo(res.info);
      setMsg(res.ok ? '' : res.error);
      setRecording(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); api.pauseShortcuts(false); };
  }, [recording]);

  const W = window.innerWidth;
  const H = window.innerHeight;
  const CW = 300;
  let left = anchor.x + anchor.w + 18;
  if (left + CW > W - 12) left = anchor.x - CW - 18;
  left = Math.max(12, Math.min(left, W - CW - 12));
  const top = Math.max(12, Math.min(anchor.y + anchor.h - 380, H - 400));

  return (
    <motion.div
      className="ledger-scrim"
      data-hit
      data-shape
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.1 } }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !recording) onClose(); }}
    >
      <motion.div
        className="about shortcuts"
        style={{ left, top, width: CW }}
        initial={{ y: 20, opacity: 0, rotate: 1.0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, rotate: -0.3, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 430, damping: 30, mass: 0.85 }}
      >
        <button className="ledger__close" onClick={onClose} aria-label="Close">×</button>
        <div className="about__brand">· SPIKED ·</div>
        <div className="shortcuts__title">KEYBOARD SHORTCUTS</div>
        <div className="slip__rule" />
        {info && ROWS.map((r) => {
          const st = info.status[r.name];
          return (
            <div key={r.name} className="shortcuts__row">
              <span className="shortcuts__label">
                {r.label}
                {r.hint && <em className="shortcuts__sub">{r.hint}</em>}
                {st === 'taken' && <em className="shortcuts__warn">used by another app</em>}
              </span>
              <button
                className={`shortcuts__rec${recording === r.name ? ' shortcuts__rec--on' : ''}`}
                onClick={() => { setMsg(''); setRecording(recording === r.name ? null : r.name); }}
              >
                {recording === r.name ? 'press keys…' : <Keys accel={info.shortcuts[r.name]} />}
              </button>
            </div>
          );
        })}
        <div className="shortcuts__hint">
          {recording ? 'Esc cancels · Backspace turns it off' : 'Click a shortcut, then press the new keys.'}
        </div>
        {msg && <div className="shortcuts__msg">{msg}</div>}
        <button className="shortcuts__reset" onClick={async () => { setInfo(await api.resetShortcuts()); setMsg(''); }}>reset to defaults</button>

        {info && info.wayland && (
          <>
            <div className="slip__rule" />
            <div className="shortcuts__note">
              <b>Ubuntu / Wayland:</b> apps can't listen for keys while another app is focused, so these only work
              some of the time. For a shortcut that always works, add it in
              {' '}<i>Settings &gt; Keyboard &gt; Keyboard Shortcuts &gt; Custom Shortcuts</i> with this command:
            </div>
            <div className="shortcuts__cmd">
              <code>{info.command}</code>
              <button onClick={async () => { await api.copyText(info.command); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? 'copied' : 'copy'}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
