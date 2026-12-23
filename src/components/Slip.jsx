import { memo } from 'react';
import { motion } from 'framer-motion';
import { CHECK, SLIP, isChecklist, slipH, wrapLines } from '../layout.js';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function fmtDate(iso) {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(iso + 'T00:00:00') : new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}
export function fmtTime(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const PRI = { low: 1, med: 2, high: 3 };
const INK = '#26398f';

function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h >>>= 0) % 1000) / 1000; };
}

function Barcode({ seed }) {
  const bars = [];
  let x = 0;
  let s = seed * 9301 + 49297;
  for (let i = 0; i < 26 && x < 56; i++) {
    s = (s * 9301 + 49297) % 233280;
    const w = 1 + (s % 3) * 0.6;
    if (i % 2 === 0) bars.push(<rect key={i} x={x} y={0} width={w} height={11} />);
    x += w + 0.7;
  }
  return <svg className="barcode" viewBox="0 0 56 11" width="56" height="11" aria-hidden="true">{bars}</svg>;
}

function Point({ item }) {
  const lines = wrapLines(item.text, CHECK.cols);
  const h = lines.length * CHECK.line;
  const rnd = seeded(item.id);
  const textX = 13;
  const strokes = lines.map((ln, i) => {
    const y = i * CHECK.line + 6.4;
    const x0 = textX - 1.5 - rnd() * 1.5;
    const x1 = textX + Math.max(2, ln.length) * CHECK.charW + 1 + rnd() * 2;
    const a = (rnd() - 0.5) * 1.6;
    const b = (rnd() - 0.5) * 2.2;
    const c = (rnd() - 0.5) * 1.6;
    return { d: `M ${x0.toFixed(1)} ${(y + a).toFixed(1)} Q ${((x0 + x1) / 2).toFixed(1)} ${(y + b).toFixed(1)} ${x1.toFixed(1)} ${(y + c).toFixed(1)}`, len: ln.length };
  });
  let delay = 0;
  return (
    <div className={`slip__point${item.done ? ' slip__point--done' : ''}`} data-item-id={item.id} style={{ height: h }}>
      <span className="slip__box" />
      <span className="slip__ptext">{item.text}</span>
      <svg className="slip__ink" width={SLIP.w} height={h + 4} viewBox={`0 -2 ${SLIP.w} ${h + 4}`} aria-hidden="true">
        {strokes.map((s, i) => {
          const dur = 0.12 + 0.2 * (s.len / CHECK.cols);
          const el = (
            <motion.path
              key={i}
              d={s.d}
              stroke={INK}
              strokeWidth="1.25"
              strokeLinecap="round"
              fill="none"
              initial={false}
              animate={{ pathLength: item.done ? 1 : 0, opacity: item.done ? 0.92 : 0 }}
              transition={{ pathLength: { duration: dur, delay: item.done ? delay : 0, ease: [0.4, 0, 0.6, 1] }, opacity: { duration: 0.05, delay: item.done ? delay : 0.15 } }}
            />
          );
          delay += dur + 0.04;
          return el;
        })}
        <motion.path
          d="M 1.2 4.6 L 3.6 7.6 L 8.6 0.4"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          initial={false}
          animate={{ pathLength: item.done ? 1 : 0, opacity: item.done ? 0.95 : 0 }}
          transition={{ pathLength: { duration: 0.16, delay: item.done ? delay : 0 }, opacity: { duration: 0.05, delay: item.done ? delay : 0.15 } }}
        />
      </svg>
    </div>
  );
}

function Slip({ task, hole = false, holeStyle, faded = false }) {
  const pri = PRI[task.priority] || 0;
  const list = isChecklist(task);
  const done = list ? task.items.filter((i) => i.done).length : 0;
  return (
    <div className={`slip${faded ? ' slip--faded' : ''}${list ? ' slip--list' : ''}`} style={{ height: slipH(task) }}>
      <div className="slip__shadow" aria-hidden="true" />
      <div className="slip__shadow--lift" aria-hidden="true" />
      <div className="slip__paper">
        <div className="slip__brand">· SPIKED ·</div>
        <div className="slip__meta">
          <span>№ {String(task.number).padStart(4, '0')}</span>
          {list && <span className={`slip__count${done === task.items.length ? ' slip__count--all' : ''}`}>{done}/{task.items.length}</span>}
          <span>{fmtDate(task.createdAt)}</span>
        </div>
        <div className="slip__rule" />
        <div className={`slip__head${list ? '' : ' slip__head--plain'}`}>{task.text}</div>
        {task.note && <div className="slip__note">{task.note}</div>}
        {list && (
          <>
            <div className="slip__rule" />
            <div className="slip__points">
              {task.items.map((it) => <Point key={it.id} item={it} />)}
            </div>
          </>
        )}
        <div className="slip__fill" />
        <div className="slip__rule" />
        <div className="slip__foot">
          <div className="slip__row">
            <span>{task.dueDate ? `DUE ${fmtDate(task.dueDate)}` : 'NO DUE DATE'}</span>
          </div>
          <div className="slip__row">
            <span className="slip__pri" aria-label={`priority ${task.priority || 'none'}`}>
              {pri ? (
                <>
                  {[1, 2, 3].map((n) => <i key={n} className={n <= pri ? 'on' : ''} />)}
                  <b>{task.priority === 'high' ? 'URGENT' : task.priority === 'med' ? 'NORMAL' : 'LOW'}</b>
                </>
              ) : <b>-</b>}
            </span>
            <span>{fmtTime(task.createdAt)}</span>
          </div>
          <Barcode seed={task.number} />
        </div>
      </div>
      {hole !== false && <motion.div className="slip__hole" style={holeStyle} />}
    </div>
  );
}

export default memo(Slip);
