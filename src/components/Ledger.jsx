import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { fmtDate, fmtTime } from './Slip.jsx';

function dayKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (dayKey(d.toISOString()) === dayKey(today.toISOString())) return 'TODAY';
  if (dayKey(d.toISOString()) === dayKey(y.toISOString())) return 'YESTERDAY';
  return fmtDate(iso);
}

const LW = 340;
const LH = 482;

export default function Ledger({ completed, spike, onClose, onRestore, onDelete, onClear }) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  let left = spike.cx - LW - 90;
  if (left < 12) left = spike.cx + 90;
  left = Math.max(12, Math.min(left, W - LW - 12));
  const top = Math.max(12, Math.min(spike.baseY - LH + 10, H - LH - 12));
  const fromRight = spike.cx > left + LW / 2;
  const [confirm, setConfirm] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const onSpike = completed.filter((t) => t.status === 'completed').length;
  const groups = useMemo(() => {
    const sorted = [...completed].sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    const out = [];
    for (const t of sorted) {
      const k = dayKey(t.completedAt);
      if (!out.length || out[out.length - 1].key !== k) out.push({ key: k, label: dayLabel(t.completedAt), items: [] });
      out[out.length - 1].items.push(t);
    }
    return out;
  }, [completed]);

  const todayCount = groups[0]?.label === 'TODAY' ? groups[0].items.length : 0;

  return (
    <motion.div
      className="ledger-scrim"
      data-hit
      data-shape
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25, delay: 0.1 } }}
      transition={{ duration: 0.25 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="ledger"
        style={{ left, top, width: LW, height: LH, transformOrigin: fromRight ? '100% 100%' : '0% 100%' }}
        initial={{ y: 28, opacity: 0, rotate: 1.2, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, rotate: -0.3, scale: 1 }}
        exit={{ y: 20, opacity: 0, rotate: 0.8, scale: 0.97, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.85 }}
      >
        <div className="ledger__head">
          <div className="ledger__brand">· SPIKED ·</div>
          <div className="ledger__title">COMPLETED LEDGER</div>
          <div className="ledger__stats">
            <span>TOTAL {String(completed.length).padStart(3, '0')}</span>
            <span>ON SPIKE {String(onSpike).padStart(2, '0')}</span>
            <span>TODAY {String(todayCount).padStart(2, '0')}</span>
          </div>
          {onSpike > 0 && (
            <div className="ledger__clear">
              {confirmClear ? (
                <>
                  <span>Take {onSpike} {onSpike === 1 ? 'slip' : 'slips'} off the spike?</span>
                  <button className="danger" onClick={onClear}>clear</button>
                  <button onClick={() => setConfirmClear(false)}>cancel</button>
                </>
              ) : (
                <button onClick={() => setConfirmClear(true)}>Clear spike</button>
              )}
            </div>
          )}
          <button className="ledger__close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ledger__body">
          {groups.length === 0 && (
            <div className="ledger__empty">The spike is empty.<br />Click a slip on the desk when it's done.</div>
          )}
          {groups.map((g) => (
            <div key={g.key} className="ledger__group">
              <div className="ledger__day"><span>{g.label}</span></div>
              {g.items.map((t) => (
                <div key={t.id} className={`ledger__item${t.status === 'archived' ? ' ledger__item--archived' : ''}`}>
                  <div className="ledger__line">
                    <span className="ledger__no">№{String(t.number).padStart(4, '0')}</span>
                    <span className="ledger__text">{t.text}</span>
                  </div>
                  {t.note && <div className="ledger__note">{t.note}</div>}
                  {t.items && t.items.length > 0 && (
                    <ul className="ledger__points">
                      {t.items.map((it) => <li key={it.id} className={it.done ? 'done' : ''}>{it.text}</li>)}
                    </ul>
                  )}
                  <div className="ledger__sub">
                    <span>{fmtDate(t.createdAt).slice(0, 6)} {fmtTime(t.createdAt)} · spiked {fmtTime(t.completedAt)}</span>
                    <span className="ledger__actions">
                      {confirm === t.id ? (
                        <>
                          <button className="danger" onClick={() => { setConfirm(null); onDelete(t); }}>delete?</button>
                          <button onClick={() => setConfirm(null)}>keep</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => onRestore(t)} title="Put back on the desk">unspike</button>
                          <button onClick={() => setConfirm(t.id)} title="Delete permanently">×</button>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="ledger__end">- END OF ROLL -</div>
          <div className="ledger__credit">SPIKED · MADE BY ADITYA</div>
        </div>
        <div className="ledger__tear" />
      </motion.div>
    </motion.div>
  );
}
