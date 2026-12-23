import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { api, isElectron } from './api.js';
import Printer from './components/Printer.jsx';
import DeskSlip from './components/DeskSlip.jsx';
import FlyingSlip from './components/FlyingSlip.jsx';
import Spike from './components/Spike.jsx';
import Ledger from './components/Ledger.jsx';
import About from './components/About.jsx';
import Shortcuts from './components/Shortcuts.jsx';
import EditCard from './components/EditCard.jsx';
import { playPaper } from './sound.js';
import {
  STACK_VISIBLE, stackPose, deskPose, findSlipSpot, defaultLayout,
  clampPrinter, clampSpike, clampSlip, isOverSpike, SLIP, slipH, isChecklist, PRINTER, PRINTER_H,
} from './layout.js';
import { setSoundEnabled, playCrumple, playPen, unlockAudio } from './sound.js';
import { isBusy, onBusy } from './interaction.js';

const byCreated = (a, b) => a.createdAt.localeCompare(b.createdAt) || a.number - b.number;
const byCompleted = (a, b) => (a.completedAt || '').localeCompare(b.completedAt || '');
const hasPos = (t) => Number.isFinite(t.x) && Number.isFinite(t.y);

function useViewport() {
  const [size, setSize] = useState({ W: window.innerWidth, H: window.innerHeight });
  useEffect(() => {
    // ignore bogus sizes reported while minimizing
    const on = () => {
      if (window.innerWidth < 500 || window.innerHeight < 400) return;
      setSize({ W: window.innerWidth, H: window.innerHeight });
    };
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

export default function App() {
  const { W, H } = useViewport();
  const [tasks, setTasks] = useState([]);
  const [layout, setLayout] = useState(null);
  const [queue, setQueue] = useState([]);
  const [job, setJob] = useState(null);
  const [arrivals, setArrivals] = useState({});
  const [flights, setFlights] = useState({});
  const [discarding, setDiscarding] = useState({});
  const [ledger, setLedger] = useState(false);
  const [about, setAbout] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [editing, setEditing] = useState(null); // {id, pose}
  const [bumps, setBumps] = useState({});
  const [drawer, setDrawer] = useState(false);
  const [hot, setHot] = useState(false); // dragging a slip over the spike
  const busyPrinting = useRef(false);
  const tasksRef = useRef([]);
  tasksRef.current = tasks;

  useEffect(() => {
    api.snapshot().then(({ tasks: t, settings: s }) => {
      const def = defaultLayout(window.innerWidth, window.innerHeight);
      const lay = { printer: s.printerPos || def.printer, spike: s.spikePos || def.spike };
      // older data has no positions
      const placed = [];
      const out = t.map((task) => {
        if (task.status !== 'pending' || hasPos(task)) { if (task.status === 'pending') placed.push(task); return task; }
        const spot = findSlipSpot({ printer: lay.printer, spike: lay.spike, slips: placed, W: window.innerWidth, H: window.innerHeight });
        const nt = { ...task, ...spot };
        placed.push(nt);
        api.moveTask(task.id, spot.x, spot.y);
        return nt;
      });
      setTasks(out);
      setLayout(lay);
      setSoundEnabled(s.sound);
    });
    const offS = api.onSettings((s) => setSoundEnabled(s.sound));
    const offA = api.onAbout(() => setAbout(true));
    const offK = api.onShortcuts(() => setKeysOpen(true));
    const offR = api.onLayoutReset(() => {
      const def = defaultLayout(window.innerWidth, window.innerHeight);
      setLayout(def);
      api.setSetting('printerPos', def.printer);
      api.setSetting('spikePos', def.spike);
    });
    return () => { offS(); offR(); offA(); offK(); };
  }, []);

  const patch = useCallback((t) => setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, ...t, x: x.x, y: x.y } : x))), []);

  const printer = layout ? clampPrinter(layout.printer, W, H) : null;
  const spike = layout ? clampSpike(layout.spike, W, H) : null;

  const pending = useMemo(
    () => tasks.filter((t) => t.status === 'pending' && t.id !== job?.id).sort(byCreated),
    [tasks, job],
  );
  const completed = useMemo(
    () => tasks.filter((t) => t.status === 'completed' && !flights[t.id]).sort(byCompleted),
    [tasks, flights],
  );
  const allCompleted = useMemo(() => tasks.filter((t) => t.status === 'completed' || t.status === 'archived'), [tasks]);
  const [clearing, setClearing] = useState(false);

  const setTaskPos = useCallback((id, p) => {
    const c = clampSlip(p, window.innerWidth, window.innerHeight);
    setTasks((all) => all.map((t) => (t.id === id ? { ...t, x: c.x, y: c.y } : t)));
    api.moveTask(id, c.x, c.y);
  }, []);

  const freeSpot = useCallback((excludeId, h) => findSlipSpot({
    printer, spike, W, H, h,
    // keep clear of the details drawer while it's open
    extra: drawer ? [printer.x > 236
      ? { x: printer.x - 240, y: printer.y + PRINTER_H - 440, w: 240, h: 440 }
      : { x: printer.x + PRINTER.w, y: printer.y + PRINTER_H - 440, w: 240, h: 440 }] : [],
    slips: tasks.filter((t) => t.status === 'pending' && t.id !== excludeId && hasPos(t)),
  }), [printer, spike, W, H, tasks, drawer]);

  const submit = useCallback((drafts) => setQueue((q) => [...q, ...drafts]), []);

  useEffect(() => {
    if (job || busyPrinting.current || !queue.length) return;
    busyPrinting.current = true;
    const [next, ...rest] = queue;
    setQueue(rest);
    api.createTask(next).then((task) => {
      setTasks((all) => [...all, task]);
      setJob(task);
    }).catch(() => { busyPrinting.current = false; });
  }, [queue, job]);

  const onCut = useCallback((task, pose) => {
    const spot = freeSpot(task.id, slipH(task));
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, ...spot } : t)));
    api.moveTask(task.id, spot.x, spot.y);
    setArrivals((a) => ({ ...a, [task.id]: pose }));
    setJob(null);
    busyPrinting.current = false;
  }, [freeSpot]);

  const complete = useCallback((task, pose) => {
    unlockAudio();
    const k = Math.min(
      tasks.filter((t) => t.status === 'completed').length,
      STACK_VISIBLE - 1,
    );
    const to = stackPose(k, task.id, spike, slipH(task));
    setFlights((f) => ({ ...f, [task.id]: { from: pose, to } }));
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, status: 'completed', completedAt: new Date().toISOString() } : t)));
    api.completeTask(task.id).then(patch);
  }, [tasks, patch, spike]);

  const completeRef = useRef(complete);
  completeRef.current = complete;

  const landed = useCallback((id) => {
    setFlights((f) => { const n = { ...f }; delete n[id]; return n; });
  }, []);

  const dropSlip = useCallback((task, pose, pointer) => {
    setHot(false);
    if (!isOverSpike(pointer, spike)) return false;
    if (isChecklist(task) && !task.items.every((i) => i.done)) return 'refused';
    complete(task, pose);
    return true;
  }, [spike, complete]);

  const autoSpike = useRef({});
  const toggleItem = useCallback((task, itemId) => {
    unlockAudio();
    const it = task.items.find((i) => i.id === itemId);
    if (!it) return;
    const done = !it.done;
    if (done) playPen(it.text.length);
    const items = task.items.map((i) => (i.id === itemId ? { ...i, done, doneAt: done ? new Date().toISOString() : null } : i));
    const updated = { ...task, items };
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, items } : t)));
    api.toggleItem(task.id, itemId, done);
    clearTimeout(autoSpike.current[task.id]);
    if (items.every((i) => i.done)) {
      // wait for the last pen stroke
      autoSpike.current[task.id] = setTimeout(() => {
        const cur = tasksRef.current.find((t) => t.id === task.id);
        if (cur && cur.status === 'pending' && isChecklist(cur) && cur.items.every((i) => i.done)) {
          completeRef.current(cur, deskPose({ ...cur, ...clampSlip(cur, window.innerWidth, window.innerHeight) }));
        }
      }, 1000);
    }
    return updated;
  }, []);

  const dragState = useCallback((on, pt) => {
    setHot(!!(on && pt && isOverSpike(pt, spike)));
  }, [spike]);

  const discard = useCallback((task) => { playCrumple(); setDiscarding((d) => ({ ...d, [task.id]: true })); }, []);
  const discarded = useCallback((id) => {
    api.deleteTask(id);
    setTasks((all) => all.filter((t) => t.id !== id));
    setDiscarding((d) => { const n = { ...d }; delete n[id]; return n; });
  }, []);

  const restore = useCallback((task) => {
    const vis = completed.slice(-STACK_VISIBLE);
    const i = vis.findIndex((t) => t.id === task.id);
    const k = i < 0 ? Math.min(vis.length, STACK_VISIBLE - 1) : i;
    const from = stackPose(k, task.id, spike, slipH(task));
    const spot = freeSpot(task.id, slipH(task));
    setArrivals((a) => ({ ...a, [task.id]: from }));
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, ...spot, status: 'pending', completedAt: null } : t)));
    api.restoreTask(task.id).then(patch);
    api.moveTask(task.id, spot.x, spot.y);
    setLedger(false);
  }, [completed, patch, spike, freeSpot]);

  const clearSpike = useCallback(() => {
    setLedger(false);
    setClearing(true);
    // let the slips lift off the rod first
    setTimeout(() => {
      const at = new Date().toISOString();
      setTasks((all) => all.map((t) => (t.status === 'completed' ? { ...t, status: 'archived', archivedAt: at } : t)));
      api.clearSpike();
      setClearing(false);
    }, 900);
  }, []);

  const saveEdit = useCallback((patch) => {
    const id = editing && editing.id;
    setEditing(null);
    if (!id) return;
    api.updateTask(id, patch).then((t) => {
      setTasks((all) => all.map((x) => (x.id === id ? { ...t, x: x.x, y: x.y } : x)));
      setBumps((b) => ({ ...b, [id]: (b[id] || 0) + 1 }));
      playPaper();
    });
  }, [editing]);

  const remove = useCallback((task) => {
    api.deleteTask(task.id);
    setTasks((all) => all.filter((t) => t.id !== task.id));
  }, []);

  const movePrinterEnd = useCallback((p) => {
    const c = clampPrinter(p, window.innerWidth, window.innerHeight);
    setLayout((l) => ({ ...l, printer: c }));
    api.setSetting('printerPos', c);
  }, []);
  const moveSpikeEnd = useCallback((s) => {
    const c = clampSpike(s, window.innerWidth, window.innerHeight);
    setLayout((l) => ({ ...l, spike: c }));
    api.setSetting('spikePos', c);
  }, []);
  const openLedger = useCallback(() => setLedger(true), []);
  const openAbout = useCallback(() => setAbout(true), []);
  const hideApp = useCallback(() => api.hide(), []);

  const ledgerRef = useRef(false);
  ledgerRef.current = ledger || about || keysOpen || !!editing;
  const shapeRef = useRef(() => {});
  useEffect(() => {
    if (!isElectron) return undefined;
    if (api.platform === 'linux') {
      let last = '';
      const update = () => {
        let rects;
        if (isBusy() || ledgerRef.current) {
          rects = [{ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }];
        } else {
          rects = [...document.querySelectorAll('[data-shape]')].map((el) => {
            const r = el.getBoundingClientRect();
            const pad = 16;
            const x = Math.max(0, Math.floor(r.left - pad));
            const y = Math.max(0, Math.floor(r.top - pad));
            return { x, y, width: Math.ceil(r.right + pad) - x, height: Math.ceil(r.bottom + pad) - y };
          }).filter((r) => r.width > 0 && r.height > 0);
        }
        const key = JSON.stringify(rects);
        if (key !== last) { last = key; api.setShape(rects); }
      };
      shapeRef.current = update;
      const iv = setInterval(update, 250);
      const off = onBusy(() => update());
      update();
      return () => { clearInterval(iv); off(); };
    }
    let last = null;
    let raf = 0;
    let px = 0;
    let py = 0;
    const check = () => {
      raf = 0;
      const el = document.elementFromPoint(px, py);
      const hit = isBusy() || !!(el && el.closest('[data-hit]'));
      if (hit !== last) { last = hit; api.setClickThrough(!hit); }
    };
    const onMove = (e) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(check);
    };
    const onLeave = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!isBusy()) { last = null; api.setClickThrough(true); }
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // refresh the linux window shape right away when something appears,
  // instead of waiting for the next poll
  useLayoutEffect(() => { shapeRef.current(); }, [ledger, about, keysOpen, editing, drawer, tasks]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setLedger(false); setAbout(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!layout) return null;
  const flying = Object.keys(flights).length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage" style={{ width: W, height: H }}>
        <Spike
          pos={spike}
          completed={completed}
          flying={flying}
          clearing={clearing}
          hot={hot}
          onOpen={openLedger}
          onMoveEnd={moveSpikeEnd}
        />

        <Printer
          pos={printer}
          job={job}
          queued={queue.length}
          onSubmit={submit}
          onCut={onCut}
          onMoveEnd={movePrinterEnd}
          onHide={hideApp}
          onAbout={openAbout}
          onDrawer={setDrawer}
        />

      {pending.map((t, i) => {
        const p = hasPos(t) ? clampSlip(t, W, H) : { x: printer.x - SLIP.w - 20, y: printer.y };
        return (
          <DeskSlip
            key={t.id}
            task={t}
            pose={deskPose({ ...t, ...p })}
            from={arrivals[t.id]}
            z={10 + i}
            onComplete={complete}
            onDiscard={discard}
            discarding={!!discarding[t.id]}
            onDiscarded={discarded}
            onMove={setTaskPos}
            onDrop={dropSlip}
            onDragState={dragState}
            onToggleItem={toggleItem}
            onEdit={(task, pose) => setEditing({ id: task.id, pose })}
            bump={bumps[t.id] || 0}
          />
        );
      })}

      {Object.entries(flights).map(([id, f]) => {
        const task = tasks.find((t) => t.id === id);
        if (!task) return null;
        return <FlyingSlip key={id} task={task} from={f.from} to={f.to} spike={spike} onDone={landed} />;
      })}

      <AnimatePresence>
        {editing && tasks.find((t) => t.id === editing.id) && (
          <EditCard
            key={editing.id}
            task={tasks.find((t) => t.id === editing.id)}
            pose={editing.pose}
            onSave={saveEdit}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {keysOpen && (
          <Shortcuts anchor={{ x: printer.x, y: printer.y, w: PRINTER.w, h: PRINTER_H }} onClose={() => setKeysOpen(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {about && (
          <About anchor={{ x: printer.x, y: printer.y, w: PRINTER.w, h: PRINTER_H }} onClose={() => setAbout(false)} onShortcuts={() => { setAbout(false); setKeysOpen(true); }} />
        )}
      </AnimatePresence>

        <AnimatePresence>
          {ledger && (
            <Ledger
              completed={allCompleted}
              spike={spike}
              onClose={() => setLedger(false)}
              onRestore={restore}
              onDelete={remove}
              onClear={clearSpike}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
