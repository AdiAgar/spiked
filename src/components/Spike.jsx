import { memo, useEffect, useRef, useState } from 'react';
import Slip from './Slip.jsx';
import { SPIKE, PERSPECTIVE, STACK_VISIBLE, clampSpike, stackPose, stackTopY, spikeBox, slipH } from '../layout.js';
import { dragHandler } from '../interaction.js';

const ORIGIN = { cx: 0, baseY: 0 };

const StackSlip = memo(function StackSlip({ task, k, depth, off }) {
  const p = stackPose(k, task.id, ORIGIN, slipH(task));
  const shade = Math.min(0.22, depth * 0.012);
  return (
    <div
      className={`stackslip${off ? ' stackslip--off' : ''}`}
      style={{
        animationDelay: off ? `${Math.min(depth, 30) * 12}ms` : undefined,
        // keep in sync with framer's transform order (see FlyingSlip)
        transform: `translate(${p.x}px, ${p.y}px) perspective(${PERSPECTIVE}px) scale(${p.scale}) rotateX(${p.rotateX}deg) rotateZ(${p.rotateZ}deg)`,
        zIndex: 30 + k,
        '--shade': shade,
      }}
    >
      <Slip task={task} hole faded />
    </div>
  );
});

function SpikeBase({ count }) {
  const { baseRx: rx, baseRy: ry, baseDepth: d } = SPIKE;
  const w = rx * 2 + 40;
  const h = ry * 2 + d + 40;
  const ox = rx + 20;
  const oy = ry + 14;
  return (
    <svg className="spike__base" width={w} height={h} style={{ left: -ox, top: -oy }} viewBox={`0 0 ${w} ${h}`}>
      <defs>
        <linearGradient id="sb-side" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#6f7276" />
          <stop offset="0.18" stopColor="#b9bcc0" />
          <stop offset="0.38" stopColor="#eef0f2" />
          <stop offset="0.55" stopColor="#9a9da2" />
          <stop offset="0.82" stopColor="#c7cacd" />
          <stop offset="1" stopColor="#5d6064" />
        </linearGradient>
        <radialGradient id="sb-top" cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fbfbfc" />
          <stop offset="0.45" stopColor="#d5d7da" />
          <stop offset="0.8" stopColor="#a8abaf" />
          <stop offset="1" stopColor="#8b8e92" />
        </radialGradient>
        <linearGradient id="sb-brush" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.12" />
        </linearGradient>
        <radialGradient id="sb-shadow-grad" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="rgba(25,20,12,0.42)" />
          <stop offset="0.55" stopColor="rgba(25,20,12,0.22)" />
          <stop offset="1" stopColor="rgba(25,20,12,0)" />
        </radialGradient>
      </defs>
      <ellipse cx={ox + 4} cy={oy + d + 6} rx={rx + 18} ry={ry + 12} fill="url(#sb-shadow-grad)" />
      <path d={`M ${ox - rx} ${oy} L ${ox - rx} ${oy + d} A ${rx} ${ry} 0 0 0 ${ox + rx} ${oy + d} L ${ox + rx} ${oy} Z`} fill="url(#sb-side)" />
      <path d={`M ${ox - rx} ${oy + d} A ${rx} ${ry} 0 0 0 ${ox + rx} ${oy + d}`} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
      <ellipse cx={ox} cy={oy} rx={rx} ry={ry} fill="url(#sb-top)" />
      <ellipse cx={ox} cy={oy} rx={rx} ry={ry} fill="url(#sb-brush)" />
      <ellipse cx={ox} cy={oy} rx={rx - 0.5} ry={ry - 0.5} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
      <ellipse cx={ox} cy={oy} rx={rx - 9} ry={ry - 3} fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="1" />
      <ellipse cx={ox} cy={oy + 1} rx={7} ry={2.6} fill="#7d8085" />
      <ellipse cx={ox} cy={oy} rx={5.5} ry={2} fill="#d9dbde" />
      <text x={ox} y={oy + d + ry - 6} textAnchor="middle" className="spike__count">
        {count > 0 ? `${count} DONE` : ''}
      </text>
    </svg>
  );
}

function Spike({ pos, completed, onOpen, flying, clearing, hot, onMoveEnd }) {
  const visible = completed.slice(-STACK_VISIBLE);
  const topY = stackTopY(visible.length, ORIGIN);
  const tip = -SPIKE.height;
  const [dragging, setDragging] = useState(false);
  const posRef = useRef(pos);
  posRef.current = pos;
  const start = useRef(null);
  const rootRef = useRef(null);
  const rafRef = useRef(0);
  const livePosRef = useRef(pos);
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);
  const box = spikeBox(ORIGIN);

  const onPointerDown = dragHandler({
    shouldIgnore: () => flying,
    onStart: () => { start.current = posRef.current; livePosRef.current = posRef.current; setDragging(true); },
    onMove: (dx, dy) => {
      livePosRef.current = clampSpike({ cx: start.current.cx + dx, baseY: start.current.baseY + dy }, window.innerWidth, window.innerHeight);
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          if (rootRef.current) {
            rootRef.current.style.transform = `translate3d(${livePosRef.current.cx}px, ${livePosRef.current.baseY}px, 0)`;
          }
        });
      }
    },
    onEnd: (dx, dy) => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      const next = clampSpike({ cx: start.current.cx + dx, baseY: start.current.baseY + dy }, window.innerWidth, window.innerHeight);
      posRef.current = next;
      setDragging(false);
      onMoveEnd(next);
    },
    onTap: () => onOpen(),
  });

  return (
    <div
      ref={rootRef}
      className={`spike${dragging ? ' spike--dragging' : ''}${hot ? ' spike--hot' : ''}`}
      style={{ transform: `translate3d(${pos.cx}px, ${pos.baseY}px, 0)` }}
    >
      <div className="shape-box" data-shape style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
      <div className="spike__halo" style={{ left: -SPIKE.baseRx - 22, top: -SPIKE.baseRy - 8, width: (SPIKE.baseRx + 22) * 2, height: (SPIKE.baseRy + 18) * 2 }} />
      <SpikeBase count={completed.length} />
      <div className="rod" style={{ left: -SPIKE.rod / 2, top: tip, height: SPIKE.height, width: SPIKE.rod, zIndex: 20 }}>
        <div className="rod__tip" />
      </div>
      {visible.map((t, k) => (
        <StackSlip key={t.id} task={t} k={k} depth={visible.length - 1 - k} off={clearing} />
      ))}
      {visible.length > 0 && !clearing && (
        <div className="rod" style={{ left: -SPIKE.rod / 2, top: tip, height: Math.max(0, topY - tip), width: SPIKE.rod, zIndex: 30 + STACK_VISIBLE + 2 }}>
          <div className="rod__tip" />
        </div>
      )}
      <div
        className="spike__hit"
        data-hit
        style={{ left: -70, top: tip - 10, width: 140, height: SPIKE.height + 40, zIndex: 30 + STACK_VISIBLE + 3 }}
        onPointerDown={onPointerDown}
      />
    </div>
  );
}

export default memo(Spike);
