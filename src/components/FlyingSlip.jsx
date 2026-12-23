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
  const shadowOpacity = useMotionValue(0.35);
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
      // snappy tactile lift
      await Promise.all([
        go(y, from.y - 16, { type: 'spring', stiffness: 520, damping: 28, mass: 0.7 }),
        go(scale, 1.07, { type: 'spring', stiffness: 520, damping: 26, mass: 0.7 }),
        go(shadowOpacity, 0.95, { duration: 0.13 }),
        go(rotateZ, from.rotateZ * 0.35, { duration: 0.13, ease: 'easeOut' }),
      ]);
      if (!alive) return;

      // crisp curved carry
      const hoverY = tipY - 38 - SH / 2;
      const midY = Math.min(from.y, hoverY) - 24;
      const travel = Math.hypot(to.x - from.x, hoverY - from.y);
      const carry = { duration: Math.min(0.68, 0.34 + travel / 2600), ease: [0.35, 0, 0.2, 1] };
      await Promise.all([
        go(x, to.x, carry),
        go(y, [from.y - 16, midY, hoverY], { ...carry, times: [0, 0.5, 1] }),
        go(rotateZ, to.rotateZ, carry),
        go(rotateX, FLAT.rotateX - 10, carry),
        go(scale, FLAT.scale + 0.04, carry),
      ]);
      if (!alive) return;
      await wait(35);

      // crisp pierce
      pierced.set(1);
      const pierceY = tipY + 16 - SH / 2;
      await Promise.all([
        go(y, pierceY, { duration: 0.1, ease: [0.55, 0, 0.9, 0.45] }),
        go(rotateX, FLAT.rotateX, { duration: 0.1 }),
        go(scale, FLAT.scale, { duration: 0.1 }),
      ]);
      if (!alive) return;
      playPierce();
      hole.set(1);

      // gravity drop down the rod
      const dist = Math.max(0, to.y - pierceY);
      const slideDur = Math.min(0.42, 0.16 + dist / 1100);
      await Promise.all([
        go(y, to.y, { duration: slideDur, ease: [0.4, 0, 0.65, 1] }),
        go(rotateZ, to.rotateZ + 6, { duration: slideDur, ease: 'easeIn' }),
        go(x, to.x, { duration: slideDur }),
        go(shadowOpacity, 0.18, { duration: slideDur }),
      ]);
      if (!alive) return;
      playSettle();

      // tactile spring settle matching the stack pose
      await go(rotateZ, to.rotateZ, { type: 'spring', stiffness: 380, damping: 20, mass: 0.8 });
      if (!alive) return;
      onDone(task.id);
    })();
    return () => { alive = false; setBusy(-1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <motion.div className="flyslip" style={{ x, y }}>
        <motion.div style={{ rotateZ, rotateX, scale, transformPerspective: PERSPECTIVE }}>
          <motion.div className="flyslip__shadow" style={{ opacity: shadowOpacity }} aria-hidden="true" />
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
