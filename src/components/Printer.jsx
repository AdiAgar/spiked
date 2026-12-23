import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimate } from 'framer-motion';
import Slip, { fmtDate } from './Slip.jsx';
import { PRINTER, SLOT_W, SLOT_OFFSET, SLIP, clampPrinter, emergedOf, printerBox, slipH } from '../layout.js';
import { playPrint, playCut, playButton, unlockAudio } from '../sound.js';
import { api } from '../api.js';

const MAX_POINTS = 12;
import { dragHandler, setBusy } from '../interaction.js';

const FEED_S = 1.15;
const PRIORITIES = [
  { key: 'low', label: 'L', title: 'Low priority' },
  { key: 'med', label: 'M', title: 'Normal priority' },
  { key: 'high', label: 'H', title: 'Urgent' },
];

const fmtShort = (iso) => fmtDate(iso).slice(0, 6);

function PrintJob({ task, onCut, onPhase, getPos }) {
  const [scope, animate] = useAnimate();
  const [cut, setCut] = useState(false);
  const H = slipH(task);
  const feed = FEED_S * Math.min(1.8, H / SLIP.h);

  useEffect(() => {
    let cancelled = false;
    setBusy(1);
    (async () => {
      onPhase('feeding');
      playPrint(feed);
      await animate(scope.current, { y: [H + 4, H - 6, 0] }, {
        duration: feed, times: [0, 0.08, 1], ease: ['easeIn', 'linear'],
      });
      if (cancelled) return;
      await new Promise((r) => setTimeout(r, 70));
      onPhase('cutting');
      playCut();
      setCut(true);
      await animate(scope.current, { y: -8, rotate: 1.5 }, { type: 'spring', stiffness: 480, damping: 24, mass: 0.7 });
      if (cancelled) return;
      await new Promise((r) => setTimeout(r, 55));
      const e = emergedOf(getPos(), H);
      onCut(task, { x: e.x, y: e.y - 8, rotateZ: 1.5 });
    })();
    return () => { cancelled = true; setBusy(-1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = (PRINTER.w - SLIP.w) / 2;
  return (
    <div
      className="printjob-clip"
      style={{ left: left - 14, top: SLOT_OFFSET - H - 40, width: SLIP.w + 28, height: H + 40 }}
    >
      <motion.div
        ref={scope}
        className={`printjob${cut ? ' printjob--cut' : ''}`}
        style={{ left: 14, top: 40, y: H + 4, transformOrigin: '50% 100%' }}
      >
        <Slip task={task} />
      </motion.div>
    </div>
  );
}

function Printer({ pos, job, queued, onSubmit, onCut, onMoveEnd, onHide, onAbout, onDrawer }) {
  const [text, setText] = useState('');
  const [priority, setPriority] = useState(null);
  const [due, setDue] = useState('');
  const [phase, setPhase] = useState('idle');
  const [pressed, setPressed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [listMode, setListMode] = useState(false);
  const [points, setPoints] = useState([]);
  const [pointText, setPointText] = useState('');
  const [note, setNote] = useState('');
  const pointRef = useRef(null);
  const noteRef = useRef(null);
  const inputRef = useRef(null);
  const dateRef = useRef(null);
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => { if (!job) setPhase('idle'); }, [job]);
  useEffect(() => { onDrawer && onDrawer(listMode); }, [listMode, onDrawer]);

  const reset = () => {
    setText('');
    setPriority(null);
    setDue('');
    setPoints([]);
    setPointText('');
    setNote('');
    setListMode(false);
    inputRef.current?.focus();
  };

  const submit = (lines) => {
    if (listMode && !lines) {
      const header = text.trim();
      const all = [...points, pointText.trim()].filter(Boolean).slice(0, MAX_POINTS);
      if (!header) { inputRef.current?.focus(); return; }
      unlockAudio();
      onSubmit([{ text: header, note: note.trim() || null, priority, dueDate: due || null, items: all.length ? all : null }]);
      reset();
      return;
    }
    const items = (lines || [text]).map((l) => l.trim()).filter(Boolean);
    if (!items.length) { inputRef.current?.focus(); return; }
    unlockAudio();
    onSubmit(items.map((t) => ({ text: t, priority, dueDate: due || null })));
    reset();
  };

  const addPoints = (list) => {
    const clean = list.map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
    if (!clean.length) return;
    setPoints((p) => [...p, ...clean].slice(0, MAX_POINTS));
    setPointText('');
  };

  const toggleList = () => {
    playButton();
    setListMode((m) => {
      const next = !m;
      setTimeout(() => (next && text.trim() ? noteRef.current : inputRef.current)?.focus(), 30);
      return next;
    });
  };

  const pressPrint = () => {
    playButton();
    setPressed(true);
    setTimeout(() => setPressed(false), 140);
    submit();
  };

  const start = useRef(null);
  const rootRef = useRef(null);
  const rafRef = useRef(0);
  const livePosRef = useRef(pos);
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);
  const onPointerDown = dragHandler({
    shouldIgnore: (e) => !!e.target.closest('button, input, .printer__window'),
    onStart: () => { start.current = posRef.current; livePosRef.current = posRef.current; setDragging(true); },
    onMove: (dx, dy) => {
      livePosRef.current = clampPrinter({ x: start.current.x + dx, y: start.current.y + dy }, window.innerWidth, window.innerHeight);
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          if (rootRef.current) {
            rootRef.current.style.transform = `translate3d(${livePosRef.current.x}px, ${livePosRef.current.y}px, 0)`;
          }
        });
      }
    },
    onEnd: (dx, dy) => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      const next = clampPrinter({ x: start.current.x + dx, y: start.current.y + dy }, window.innerWidth, window.innerHeight);
      posRef.current = next;
      setDragging(false);
      onMoveEnd(next);
    },
    onTap: () => inputRef.current?.focus(),
  });

  const busy = !!job;
  const led = busy ? 'busy' : text.trim() ? 'ready' : 'idle';
  const box = printerBox({ x: 0, y: 0 });

  return (
    <div
      ref={rootRef}
      className={`printer${dragging ? ' printer--dragging' : ''}${listMode ? ' printer--drawer' : ''}`}
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`, width: PRINTER.w }}
    >
      <div className="shape-box" data-shape style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />

      {job && <PrintJob key={job.id} task={job} onCut={onCut} onPhase={setPhase} getPos={() => posRef.current} />}

      <AnimatePresence>
        {listMode && (
          <motion.div
            className="drawer"
            data-hit
            data-shape
            style={pos.x > 236 ? { right: PRINTER.w - 4, transformOrigin: '100% 100%' } : { left: PRINTER.w - 4, transformOrigin: '0% 100%' }}
            initial={{ opacity: 0, x: pos.x > 236 ? 28 : -28, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: pos.x > 236 ? 20 : -20, scale: 0.96, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.85 }}
            onMouseDown={(e) => { if (!e.target.closest('button, input')) { e.preventDefault(); pointRef.current?.focus(); } }}
          >
            <div className="drawer__title">
              <span>{text.trim() || 'Untitled'}</span>
            </div>
            <textarea
              ref={noteRef}
              className="drawer__note"
              value={note}
              maxLength={600}
              rows={3}
              placeholder="Description (optional)"
              spellCheck={false}
              onChange={(e) => {
                setNote(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); pressPrint(); return; }
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pointRef.current?.focus(); }
                if (e.key === 'Escape') setListMode(false);
              }}
            />
            <div className="drawer__sub"><span>POINTS</span><em>{points.length}/{MAX_POINTS}</em></div>
            <ol className="drawer__list">
              {points.map((p, i) => (
                <li key={i}>
                  <span className="drawer__box" />
                  <span className="drawer__text">{p}</span>
                  <button type="button" onClick={() => setPoints((ps) => ps.filter((_, j) => j !== i))} aria-label="Remove point">×</button>
                </li>
              ))}
            </ol>
            {points.length < MAX_POINTS && (
              <input
                ref={pointRef}
                className="drawer__input"
                value={pointText}
                maxLength={100}
                placeholder={points.length ? 'Another point…' : 'Add a point (optional)…'}
                spellCheck={false}
                onChange={(e) => setPointText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const v = e.currentTarget.value;
                    if ((e.ctrlKey || e.metaKey) || !v.trim()) pressPrint();
                    else { playButton(); addPoints([v]); e.currentTarget.value = ''; }
                  }
                  if (e.key === 'Backspace' && !pointText && points.length) {
                    e.preventDefault();
                    setPointText(points[points.length - 1]);
                    setPoints((ps) => ps.slice(0, -1));
                  }
                  if (e.key === 'Escape') setListMode(false);
                }}
                onPaste={(e) => {
                  const t = e.clipboardData.getData('text');
                  if (t.includes('\n')) { e.preventDefault(); addPoints(t.split(/\r?\n/)); }
                }}
              />
            )}
            <div className="drawer__hint">Enter adds a point · Enter on an empty line or Ctrl+Enter prints</div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="printer__shell"
        data-hit
        onPointerDown={onPointerDown}
        animate={busy && phase === 'feeding' ? { y: [0, -0.6, 0.3, -0.4, 0] } : { y: 0 }}
        transition={busy && phase === 'feeding' ? { duration: 0.11, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
      >
        <div className="printer__shadow" />
        <div className="printer__lid" style={{ height: PRINTER.lidH }}>
          <div className="printer__slot" style={{ top: SLOT_OFFSET - 2, width: SLOT_W, left: (PRINTER.w - SLOT_W) / 2 }} />
          <div className={`printer__tearbar${phase === 'cutting' ? ' printer__tearbar--flash' : ''}`} style={{ top: SLOT_OFFSET + 3, width: SLOT_W + 14, left: (PRINTER.w - SLOT_W - 14) / 2 }} />
          <button className="printer__hide" onClick={onHide} title={api.platform === 'darwin' ? 'Hide Spiked (⌥⇧T)' : 'Hide Spiked (Alt+Shift+T)'} aria-label="Hide">
            <svg viewBox="0 0 10 10"><path d="M2 5h6" /></svg>
          </button>
        </div>

        <div className="printer__body" style={{ height: PRINTER.frontH }}>
          <div className="printer__head">
            <span className="printer__model">SPIKED <em>tp-80</em></span>
            <button
              type="button"
              className={`printer__listbtn${listMode ? ' printer__listbtn--on' : ''}`}
              onClick={toggleList}
              title="Add a description and points"
              aria-pressed={listMode}
            >
              <svg viewBox="0 0 12 10" aria-hidden="true"><path d="M1 1.5h1.5M4.5 1.5H11M1 5h1.5M4.5 5H11M1 8.5h1.5M4.5 8.5H11" /></svg>
              DETAILS
            </button>
            {queued > 0 && <span className="printer__queue">+{queued}</span>}
            <span className={`printer__led printer__led--${led}`} title={busy ? 'Printing' : 'Ready'} />
          </div>

          <div className="printer__window" onClick={() => inputRef.current?.focus()}>
            <input
              ref={inputRef}
              className="printer__input"
              value={text}
              maxLength={160}
              placeholder={listMode ? 'Title…' : 'Type a task…'}
              spellCheck={false}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (listMode && !(e.ctrlKey || e.metaKey) && e.currentTarget.value.trim()) noteRef.current?.focus();
                  else pressPrint();
                }
                if (e.key === 'Escape') { if (listMode) setListMode(false); else e.currentTarget.blur(); }
              }}
              onPaste={(e) => {
                const t = e.clipboardData.getData('text');
                if (!t.includes('\n')) return;
                e.preventDefault();
                const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                if (listMode) { setText(lines[0] || ''); addPoints(lines.slice(1)); pointRef.current?.focus(); }
                else submit(lines);
              }}
            />
          </div>

          <div className="printer__controls">
            <div className="printer__pri" role="radiogroup" aria-label="Priority">
              {PRIORITIES.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  title={p.title}
                  className={`keycap keycap--${p.key}${priority === p.key ? ' keycap--on' : ''}`}
                  aria-pressed={priority === p.key}
                  onClick={() => { playButton(); setPriority(priority === p.key ? null : p.key); inputRef.current?.focus(); }}
                >{p.label}</button>
              ))}
            </div>
            <button
              type="button"
              className={`printer__due${due ? ' printer__due--set' : ''}`}
              title={due ? `Due ${fmtDate(due)} - click to clear` : 'Optional due date'}
              onClick={() => {
                playButton();
                if (due) { setDue(''); return; }
                try { dateRef.current?.showPicker(); } catch { dateRef.current?.focus(); }
              }}
            >
              {due ? <>{fmtShort(due)}<span aria-hidden>×</span></> : 'DUE'}
            </button>
            <input
              ref={dateRef}
              type="date"
              className="printer__date"
              tabIndex={-1}
              value={due}
              onChange={(e) => { setDue(e.target.value); inputRef.current?.focus(); }}
            />
            <button
              type="button"
              className={`printer__print${pressed ? ' printer__print--down' : ''}`}
              onClick={pressPrint}
              title="Print (Enter)"
              aria-label="Print task"
            >
              <span>PRINT</span>
            </button>
          </div>
          <div className="printer__grille" />
          <button type="button" className="printer__credit" onClick={onAbout}>made by Aditya</button>
        </div>
        <div className="printer__feet" />
      </motion.div>
    </div>
  );
}

export default memo(Printer);
