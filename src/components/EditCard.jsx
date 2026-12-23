import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SLIP } from '../layout.js';
import { fmtDate } from './Slip.jsx';
import { api } from '../api.js';

const MAX_POINTS = 12;
const PRIORITIES = [
  { key: 'low', label: 'L' },
  { key: 'med', label: 'M' },
  { key: 'high', label: 'H' },
];

export default function EditCard({ task, pose, onSave, onClose }) {
  const [text, setText] = useState(task.text);
  const [note, setNote] = useState(task.note || '');
  const [points, setPoints] = useState((task.items || []).map((i) => ({ id: i.id, text: i.text, done: i.done })));
  const [newPoint, setNewPoint] = useState('');
  const [priority, setPriority] = useState(task.priority || null);
  const [due, setDue] = useState(task.dueDate || '');
  const titleRef = useRef(null);
  const noteRef = useRef(null);
  const pointRef = useRef(null);

  useEffect(() => {
    // jump straight to the description when there isn't one yet
    const el = task.note ? titleRef.current : noteRef.current;
    el?.focus();
    if (el === titleRef.current) el.select();
  }, [task]);

  useEffect(() => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(140, el.scrollHeight)}px`;
  }, [note]);

  const save = () => {
    if (!text.trim()) { titleRef.current?.focus(); return; }
    const items = [...points, ...(newPoint.trim() ? [{ text: newPoint }] : [])].filter((p) => p.text.trim());
    onSave({ text, note, priority, dueDate: due || null, items });
  };

  const onKeys = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  const W = window.innerWidth;
  const H = window.innerHeight;
  const CW = 260;
  let left = pose.x + SLIP.w + 16;
  if (left + CW > W - 12) left = pose.x - CW - 16;
  left = Math.max(12, Math.min(left, W - CW - 12));
  const top = Math.max(12, Math.min(pose.y, H - 470));

  return (
    <motion.div
      className="ledger-scrim"
      data-hit
      data-shape
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.1 } }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={onKeys}
    >
      <motion.div
        className="drawer editcard"
        style={{ left, top, bottom: 'auto' }}
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.85 }}
      >
        <div className="drawer__sub"><span>EDIT SLIP № {String(task.number).padStart(4, '0')}</span></div>
        <input
          ref={titleRef}
          className="editcard__title"
          value={text}
          maxLength={160}
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); noteRef.current?.focus(); } }}
        />
        <textarea
          ref={noteRef}
          className="drawer__note"
          value={note}
          maxLength={600}
          rows={3}
          placeholder="Description (optional)"
          spellCheck={false}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); pointRef.current?.focus(); } }}
        />
        <div className="drawer__sub"><span>POINTS</span><em>{points.length}/{MAX_POINTS}</em></div>
        <ol className="drawer__list">
          {points.map((p, i) => (
            <li key={p.id || i}>
              <span className={`drawer__box${p.done ? ' drawer__box--done' : ''}`} />
              <input
                className={`editcard__point${p.done ? ' editcard__point--done' : ''}`}
                value={p.text}
                maxLength={100}
                spellCheck={false}
                onChange={(e) => setPoints((ps) => ps.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
              />
              <button type="button" onClick={() => setPoints((ps) => ps.filter((_, j) => j !== i))} aria-label="Remove point">×</button>
            </li>
          ))}
        </ol>
        {points.length < MAX_POINTS && (
          <input
            ref={pointRef}
            className="drawer__input"
            value={newPoint}
            maxLength={100}
            placeholder="Add a point…"
            spellCheck={false}
            onChange={(e) => setNewPoint(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                const v = e.currentTarget.value.trim();
                if (v) { setPoints((ps) => [...ps, { text: v }]); setNewPoint(''); }
              }
            }}
          />
        )}
        <div className="editcard__row">
          <div className="printer__pri">
            {PRIORITIES.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`keycap keycap--${p.key}${priority === p.key ? ' keycap--on' : ''}`}
                onClick={() => setPriority(priority === p.key ? null : p.key)}
              >{p.label}</button>
            ))}
          </div>
          <label className="editcard__due">
            DUE
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          {due && <button type="button" className="editcard__clear" onClick={() => setDue('')} title={`Clear ${fmtDate(due)}`}>×</button>}
        </div>
        <div className="editcard__actions">
          <span className="drawer__hint">{api.platform === 'darwin' ? '⌘+Enter saves · Esc cancels' : 'Ctrl+Enter saves · Esc cancels'}</span>
          <button type="button" className="editcard__cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="editcard__save" onClick={save}>Reprint</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
