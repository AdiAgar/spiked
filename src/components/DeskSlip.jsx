import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import Slip from './Slip.jsx';
import { PERSPECTIVE, SLIP, isChecklist, slipH } from '../layout.js';
import { playPaper } from '../sound.js';
import { dragHandler, setBusy } from '../interaction.js';

const SETTLE = { type: 'tween', duration: 0.5, ease: [0.25, 0.8, 0.3, 1] };

export default function DeskSlip({
  task, pose, from, z, onComplete, onDiscard, discarding, onDiscarded, onMove, onDrop, onDragState, onToggleItem, onEdit, bump,
}) {
  const nudge = useAnimationControls();
  const [note, setNote] = useState(false);
  const list = isChecklist(task);
  const allDone = !list || task.items.every((i) => i.done);
  // little hop after the slip is reprinted with edits
  useEffect(() => {
    if (!bump) return;
    nudge.start({ y: [0, -8, 0], transition: { duration: 0.35, ease: 'easeOut' } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bump]);

  const refuse = () => {
    nudge.start({ rotate: [0, -3, 3, -2, 2, 0], transition: { duration: 0.42, ease: 'easeInOut' } });
    setNote(true);
    setBusy(1); // the note sits above the slip, outside its shape
    clearTimeout(refuse.t);
    refuse.t = setTimeout(() => { setNote(false); setBusy(-1); }, 1700);
  };
  const [menu, setMenu] = useState(false);
  const [arrived, setArrived] = useState(!from);
  const [drag, setDrag] = useState(null);
  const landedRef = useRef(false);
  const elRef = useRef(null);
  const firstPose = useRef(pose);
  const poseRef = useRef(pose);
  poseRef.current = pose;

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
    const lift = Math.min(from.y, pose.y) - 34;
    animate = {
      x: [from.x, (from.x + pose.x) / 2, pose.x],
      y: [from.y, lift, pose.y],
      rotateZ: [from.rotateZ, (from.rotateZ + pose.rotateZ) / 2 - 5, pose.rotateZ],
      rotateX: [from.rotateX || 0, 10, 0],
      scale: [from.scale || 1, 1.05, 1],
      opacity: 1,
    };
    const dist = Math.hypot(pose.x - from.x, pose.y - from.y);
    transition = { duration: Math.min(1.3, 0.75 + dist / 1800), times: [0, 0.45, 1], ease: [[0.3, 0, 0.4, 1], [0.2, 0.6, 0.3, 1]] };
  }
  if (drag) {
    animate = { x: drag.x, y: drag.y, rotateZ: pose.rotateZ * 0.5, rotateX: 0, scale: 1, opacity: 1 };
    transition = { x: { duration: 0 }, y: { duration: 0 }, default: { duration: 0.18, ease: 'easeOut' } };
  }
  if (discarding) {
    animate = { x: pose.x + 20, y: pose.y + 60, rotateZ: pose.rotateZ + 28, rotateX: 25, scale: 0.35, opacity: 0 };
    transition = { duration: 0.45, ease: [0.5, 0, 0.75, 0] };
  }

  const split = (o) => { const { x, y, ...rest } = o; return [{ x, y }, rest]; };
  const initial = from
    ? { x: from.x, y: from.y, rotateZ: from.rotateZ, rotateX: from.rotateX || 0, scale: from.scale || 1, opacity: 1 }
    : { ...pose, opacity: 0, scale: 0.96 };
  const [posInit, poseInit] = split(initial);
  const [posAnim, poseAnim] = split(animate);

  const start = useRef(null);
  const onPointerDown = dragHandler({
    shouldIgnore: () => discarding || menu,
    onStart: () => {
      start.current = { x: poseRef.current.x, y: poseRef.current.y };
      setArrived(true);
      setDrag(start.current);
      onDragState(true);
    },
    onMove: (dx, dy, ev) => {
      setDrag({ x: start.current.x + dx, y: start.current.y + dy });
      onDragState(true, { x: ev.clientX, y: ev.clientY });
    },
    onEnd: (dx, dy, ev) => {
      const p = { x: start.current.x + dx, y: start.current.y + dy };
      onDragState(false);
      const res = onDrop(task, { ...poseRef.current, x: p.x, y: p.y, rotateZ: poseRef.current.rotateZ * 0.5 }, { x: ev.clientX, y: ev.clientY });
      if (res === 'refused') refuse();
      else if (!res) onMove(task.id, p);
      setDrag(null);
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
      className={`deskslip${drag ? ' deskslip--drag' : ''}`}
      data-hit
      data-shape
      style={{ zIndex: drag || menu ? 400 : z, width: SLIP.w, height: slipH(task) }}
      initial={posInit}
      animate={posAnim}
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
        style={arrived && !drag ? undefined : { transformPerspective: PERSPECTIVE }}
        initial={poseInit}
        animate={poseAnim}
        transition={transition}
      >
        <motion.div
          className="deskslip__lift"
          whileHover={discarding || drag ? undefined : { y: -6, transition: { type: 'tween', duration: 0.2, ease: 'easeOut' } }}
          animate={nudge}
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
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14 }}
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
