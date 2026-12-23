import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import Slip from './Slip.jsx';
import { PERSPECTIVE, SLIP, isChecklist, slipH } from '../layout.js';
import { playPaper } from '../sound.js';
import { dragHandler, setBusy } from '../interaction.js';

const SETTLE = { type: 'spring', stiffness: 420, damping: 32, mass: 0.85 };

function DeskSlip({
  task, pose, from, z, onComplete, onDiscard, discarding, onDiscarded, onMove, onDrop, onDragState, onToggleItem, onEdit, bump,
}) {
  const nudge = useAnimationControls();
  const [note, setNote] = useState(false);
  const list = isChecklist(task);
  const allDone = !list || task.items.every((i) => i.done);
  // tactile bounce after the slip is reprinted with edits
  useEffect(() => {
    if (!bump) return;
    nudge.start({ y: [0, -10, 0], scale: [1, 1.03, 1], transition: { type: 'spring', stiffness: 460, damping: 20 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bump]);

  const refuse = () => {
    nudge.start({ rotate: [0, -3.5, 3.5, -2, 1.5, 0], transition: { duration: 0.36, ease: 'easeInOut' } });
    setNote(true);
    setBusy(1); // the note sits above the slip, outside its shape
    clearTimeout(refuse.t);
    refuse.t = setTimeout(() => { setNote(false); setBusy(-1); }, 1600);
  };
  const [menu, setMenu] = useState(false);
  const [arrived, setArrived] = useState(!from);
  const [dragging, setDragging] = useState(false);
  const landedRef = useRef(false);
  const elRef = useRef(null);
  const rafRef = useRef(0);
  const dragPosRef = useRef(null);
  const firstPose = useRef(pose);
  const poseRef = useRef(pose);
  poseRef.current = pose;

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  useEffect(() => {
    if (arrived) return undefined;
    setBusy(1);
    return () => setBusy(-1);
  }, [arrived]);

  useEffect(() => {
    if (!menu) return undefined;
    setBusy(1);
    const close = (e) => { if (!elRef.current?.contains(e.target)) setMenu(false); };
    const closeAll = () => setMenu(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('blur', closeAll);
    window.addEventListener('keydown', closeAll);
    return () => {
      setBusy(-1);
      window.removeEventListener('mousedown', close);
      window.removeEventListener('blur', closeAll);
      window.removeEventListener('keydown', closeAll);
    };
  }, [menu]);

  useEffect(() => {
    if (!arrived && (pose.x !== firstPose.current.x || pose.y !== firstPose.current.y)) setArrived(true);
  }, [pose.x, pose.y, arrived]);

  let animate = { x: pose.x, y: pose.y, rotateZ: pose.rotateZ, rotateX: 0, scale: 1, opacity: 1 };
  let transition = SETTLE;
  if (!arrived && from) {
    const lift = Math.min(from.y, pose.y) - 32;
    animate = {
      x: [from.x, (from.x + pose.x) / 2, pose.x],
      y: [from.y, lift, pose.y],
      rotateZ: [from.rotateZ, (from.rotateZ + pose.rotateZ) / 2 - 4, pose.rotateZ],
      rotateX: [from.rotateX || 0, 8, 0],
      scale: [from.scale || 1, 1.05, 1],
      opacity: 1,
    };
    const dist = Math.hypot(pose.x - from.x, pose.y - from.y);
    transition = { duration: Math.min(0.82, 0.48 + dist / 2400), times: [0, 0.44, 1], ease: [[0.28, 0, 0.35, 1], [0.2, 0.8, 0.25, 1]] };
  }
  if (discarding) {
    animate = { x: pose.x + 20, y: pose.y + 60, rotateZ: pose.rotateZ + 28, rotateX: 25, scale: 0.35, opacity: 0 };
    transition = { duration: 0.32, ease: [0.5, 0, 0.75, 0] };
  }

  const split = (o) => { const { x, y, ...rest } = o; return [{ x, y }, rest]; };
  const initial = from
    ? { x: from.x, y: from.y, rotateZ: from.rotateZ, rotateX: from.rotateX || 0, scale: from.scale || 1, opacity: 1 }
    : { ...pose, opacity: 0, scale: 0.94 };
  const [posInit, poseInit] = split(initial);
  const [posAnim, poseAnim] = split(animate);

  const start = useRef(null);
  const onPointerDown = dragHandler({
    shouldIgnore: () => discarding || menu,
    onStart: () => {
      start.current = { x: poseRef.current.x, y: poseRef.current.y };
      dragPosRef.current = start.current;
      setArrived(true);
      setDragging(true);
      onDragState(true);
    },
    onMove: (dx, dy, ev) => {
      const p = { x: start.current.x + dx, y: start.current.y + dy };
      dragPosRef.current = p;
      const cx = ev.clientX;
      const cy = ev.clientY;
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          if (elRef.current && dragPosRef.current) {
            elRef.current.style.transform = `translate3d(${dragPosRef.current.x}px, ${dragPosRef.current.y}px, 0)`;
          }
          onDragState(true, { x: cx, y: cy });
        });
      }
    },
    onEnd: (dx, dy, ev) => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      const p = { x: start.current.x + dx, y: start.current.y + dy };
      dragPosRef.current = null;
      setDragging(false);
      onDragState(false);
      const res = onDrop(task, { ...poseRef.current, x: p.x, y: p.y, rotateZ: poseRef.current.rotateZ * 0.5 }, { x: ev.clientX, y: ev.clientY });
      if (res === 'refused') refuse();
      else if (!res) onMove(task.id, p);
    },
    onTap: (ev) => {
      if (discarding) return;
      const point = ev.target.closest && ev.target.closest('[data-item-id]');
      if (point) { onToggleItem(task, point.getAttribute('data-item-id')); return; }
      if (!allDone) { refuse(); return; }
      onComplete(task, poseRef.current);
    },
  });

  return (
    <motion.div
      ref={elRef}
      className={`deskslip${dragging ? ' deskslip--drag' : ''}`}
      data-hit
      data-shape
      style={{ zIndex: dragging || menu ? 400 : z, width: SLIP.w, height: slipH(task) }}
      initial={posInit}
      animate={dragging ? undefined : posAnim}
      transition={transition}
      onAnimationComplete={() => {
        if (discarding) { onDiscarded(task.id); return; }
        if (!arrived) setArrived(true);
        if (from && !landedRef.current) { landedRef.current = true; playPaper(); }
      }}
    >
      <motion.div
        className="deskslip__pose"
        // no perspective at rest, it makes chromium rasterize the text blurry
        style={arrived && !dragging ? undefined : { transformPerspective: PERSPECTIVE }}
        initial={poseInit}
        animate={poseAnim}
        transition={transition}
      >
        <motion.div
          className="deskslip__lift"
          whileHover={discarding || dragging ? undefined : { y: -7, scale: 1.015, transition: { type: 'spring', stiffness: 480, damping: 26 } }}
          animate={dragging ? { y: -4, scale: 1.03, rotate: pose.rotateZ * -0.5, transition: { type: 'spring', stiffness: 460, damping: 28 } } : nudge}
          onPointerDown={onPointerDown}
          onContextMenu={(e) => { e.preventDefault(); setMenu(true); }}
        >
          <Slip task={task} />
        </motion.div>
      </motion.div>
      <AnimatePresence>
        {note && (
          <motion.div
            className="slipnote"
            initial={{ opacity: 0, y: 6, rotate: -2 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            Finish every point first
          </motion.div>
        )}
      </AnimatePresence>
      {menu && (
        <motion.div
          className="slipmenu"
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 30 }}
        >
          <button onClick={() => { setMenu(false); onEdit(task, poseRef.current); }}>Edit</button>
          <button
            disabled={!allDone}
            title={allDone ? '' : 'Tick off every point first'}
            onClick={() => { setMenu(false); onComplete(task, poseRef.current); }}
          >Spike it</button>
          <button onClick={() => { setMenu(false); onDiscard(task); }}>Discard</button>
        </motion.div>
      )}
    </motion.div>
  );
}

export default memo(DeskSlip);
