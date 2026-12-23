import { useMemo } from 'react';
import { motion } from 'framer-motion';
import qrcode from 'qrcode-generator';

const LINKS = [
  { label: 'GITHUB', handle: '@AdiAgar', url: 'https://github.com/AdiAgar' },
  { label: 'LINKEDIN', handle: 'in/adi-agar', url: 'https://www.linkedin.com/in/adi-agar' },
];

function QR({ url, size = 92 }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    const count = q.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) {
      let c = 0;
      while (c < count) {
        if (!q.isDark(r, c)) { c++; continue; }
        const start = c;
        while (c < count && q.isDark(r, c)) c++;
        path += `M${start + 2} ${r + 2}h${c - start}v1h-${c - start}z`;
      }
    }
    return { d: path, n: count + 4 };
  }, [url]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function About({ anchor, onClose, onShortcuts }) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const CW = 236;
  const CH = 340;
  let left = anchor.x + anchor.w + 18;
  if (left + CW > W - 12) left = anchor.x - CW - 18;
  left = Math.max(12, Math.min(left, W - CW - 12));
  const top = Math.max(12, Math.min(anchor.y + anchor.h - CH, H - CH - 12));

  const open = (url) => window.open(url, '_blank');

  return (
    <motion.div
      className="ledger-scrim"
      data-hit
      data-shape
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.1 } }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="about"
        style={{ left, top, width: CW }}
        initial={{ y: 20, opacity: 0, rotate: 1.2, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, rotate: -0.4, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 430, damping: 30, mass: 0.85 }}
      >
        <button className="ledger__close" onClick={onClose} aria-label="Close">×</button>
        <div className="about__brand">· SPIKED ·</div>
        <div className="about__name">Spiked</div>
        <div className="about__tag">Print it. Do it. Spike it.</div>
        <div className="about__meta">v{__APP_VERSION__}</div>
        <div className="slip__rule" />
        <div className="about__by">MADE BY ADITYA</div>
        <div className="about__qrs">
          {LINKS.map((l) => (
            <button key={l.url} className="about__qr" onClick={() => open(l.url)} title={l.url}>
              <QR url={l.url} />
              <b>{l.label}</b>
              <span>{l.handle}</span>
            </button>
          ))}
        </div>
        <div className="slip__rule" />
        <div className="about__foot">scan or click · thanks for spiking</div>
        <button className="shortcuts__reset" onClick={onShortcuts}>keyboard shortcuts</button>
      </motion.div>
    </motion.div>
  );
}
