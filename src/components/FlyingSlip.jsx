import { useEffect } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import Slip from './Slip.jsx';
import { SPIKE, FLAT, PERSPECTIVE, tipYOf, slipH } from '../layout.js';
import { setBusy } from '../interaction.js';
import { playPierce, playSettle, playButton } from '../sound.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// lift -> carry -> pierce -> slide down -> settle. Must end exactly on the stack pose.
export default function FlyingSlip({ task, from, to, spike, onDone }) {
  const tipY = tipYOf(spike);
  const SH = slipH(task);
  const x = useMotionValue(from.x);
  const y = useMotionValue(from.y);
  const rotateZ = useMotionValue(from.rotateZ);
  const rotateX = useMotionValue(from.rotateX || 0);
  const scale = useMotionValue(from.scale || 1);
  const hole = useMotionValue(0);
  const shadow = useMotionValue(0.18);
  const pierced = useMotionValue(0);

  // bit of rod drawn on top of the paper after it's pierced
  const centreY = useTransform(y, (v) => v + SH / 2);
  const segTop = tipY;
  const segH = useTransform([centreY, pierced], ([c, p]) => (p ? Math.max(0, c - segTop) : 0));

  useEffect(() => {
    let alive = true;
    setBusy(1);
    const go = (mv, v, t) => animate(mv, v, t);
    (async () => {
      playButton();
      // lift
      await Promise.all([
        go(y, from.y - 14, { duration: 0.16, ease: 'easeOut' }),
        go(scale, 1.06, { duration: 0.16, ease: 'easeOut' }),
        go(shadow, 0.34, { duration: 0.16 }),
        go(rotateZ, from.rotateZ * 0.4, { duration: 0.16 }),
      ]);
      if (!alive) return;

      // carry
      const hoverY = tipY - 42 - SH / 2;
      const midY = Math.min(from.y, hoverY) - 26;
      const travel = Math.hypot(to.x - from.x, hoverY - from.y);
      const carry = { duration: Math.min(1.05, 0.5 + travel / 2200), ease: [0.45, 0, 0.25, 1] };
      await Promise.all([
        go(x, to.x, carry),
        go(y, [from.y - 14, midY, hoverY], { ...carry, times: [0, 0.55, 1] }),
        go(rotateZ, to.rotateZ, carry),
        go(rotateX, FLAT.rotateX - 10, carry),
        go(scale, FLAT.scale + 0.03, carry),
      ]);
      if (!alive) return;
      await wait(60);

      // pierce
      pierced.set(1);
      const pierceY = tipY + 16 - SH / 2;
      await Promise.all([
        go(y, pierceY, { duration: 0.13, ease: [0.55, 0, 0.9, 0.5] }),
        go(rotateX, FLAT.rotateX, { duration: 0.13 }),
        go(scale, FLAT.scale, { duration: 0.13 }),
      ]);
      if (!alive) return;
      playPierce();
      hole.set(1);

      // slide down
      const dist = Math.max(0, to.y - pierceY);
      const slideDur = Math.min(0.62, 0.22 + dist / 900);
      await Promise.all([
        go(y, to.y, { duration: slideDur, ease: [0.45, 0, 0.6, 1] }),
        go(rotateZ, to.rotateZ + 5, { duration: slideDur, ease: 'easeIn' }),
        go(x, to.x, { duration: slideDur }),
        go(shadow, 0.18, { duration: slideDur }),
      ]);
      if (!alive) return;
      playSettle();

      // settle
      await go(rotateZ, to.rotateZ, { type: 'spring', stiffness: 260, damping: 22 });
      if (!alive) return;
      onDone(task.id);
    })();
    return () => { alive = false; setBusy(-1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shadowFilter = useTransform(shadow, (s) => `drop-shadow(0 ${Math.round(s * 30)}px ${Math.round(6 + s * 30)}px rgba(40,32,20,${s}))`);

  return (
    <>
      <motion.div className="flyslip" style={{ x, y, filter: shadowFilter }}>
        <motion.div style={{ rotateZ, rotateX, scale, transformPerspective: PERSPECTIVE }}>
          <Slip task={task} hole holeStyle={{ opacity: hole }} />
        </motion.div>
      </motion.div>
      <motion.div
        className="rod rod--segment"
        style={{ left: spike.cx - SPIKE.rod / 2, top: segTop, height: segH, width: SPIKE.rod }}
      >
        <div className="rod__tip" />
      </motion.div>
    </>
  );
}
