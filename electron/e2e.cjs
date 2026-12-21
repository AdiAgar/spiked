// e2e script, only runs when SPIKED_SELFTEST=<dir> is set.
// SPIKED_SELFTEST_MODE: full (default) | checklist | reopen | demo
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function selftest(win, outDir, app) {
  fs.mkdirSync(outDir, { recursive: true });
  const wc = win.webContents;
  const log = (...a) => fs.appendFileSync(path.join(outDir, 'log.txt'), a.join(' ') + '\n');
  const shot = async (name) => {
    const img = await wc.capturePage();
    fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG());
    log('shot', name);
  };
  const evalJs = (js) => wc.executeJavaScript(js);
  const centre = async (sel, dy = 0) => JSON.parse(await evalJs(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + ${dy === 'top' ? '30' : 'r.height / 2 + ' + dy}) }); })()`));
  const click = async (x, y, button = 'left') => {
    wc.sendInputEvent({ type: 'mouseMove', x, y });
    await sleep(30);
    wc.sendInputEvent({ type: 'mouseDown', x, y, button, clickCount: 1 });
    await sleep(40);
    wc.sendInputEvent({ type: 'mouseUp', x, y, button, clickCount: 1 });
  };
  const drag = async (from, to, steps = 18) => {
    wc.sendInputEvent({ type: 'mouseMove', x: from.x, y: from.y });
    await sleep(30);
    wc.sendInputEvent({ type: 'mouseDown', x: from.x, y: from.y, button: 'left', clickCount: 1 });
    for (let i = 1; i <= steps; i++) {
      const x = Math.round(from.x + ((to.x - from.x) * i) / steps);
      const y = Math.round(from.y + ((to.y - from.y) * i) / steps);
      wc.sendInputEvent({ type: 'mouseMove', x, y, button: 'left', modifiers: ['leftButtonDown'] });
      await sleep(16);
    }
    wc.sendInputEvent({ type: 'mouseUp', x: to.x, y: to.y, button: 'left', clickCount: 1 });
  };
  const key = (keyCode) => {
    wc.sendInputEvent({ type: 'keyDown', keyCode });
    wc.sendInputEvent({ type: 'keyUp', keyCode });
  };
  const counts = async () => evalJs(`JSON.stringify({desk: document.querySelectorAll('.deskslip').length, spike: document.querySelectorAll('.stackslip').length})`);

  wc.on('console-message', (e) => log('console', e.level, e.message));
  const mode = process.env.SPIKED_SELFTEST_MODE || 'full';

  await sleep(1500);
  await shot('00-start');
  if (mode === 'longtext') {
    const inp = await centre('.printer__input');
    await click(inp.x, inp.y);
    wc.insertText('Prepare the quarterly review deck for the finance team including revenue, churn, hiring plan and the open questions from last week\'s sync');
    await sleep(100); key('Enter');
    await sleep(3800);
    const lb = await centre('.printer__listbtn');
    await click(lb.x, lb.y);
    await sleep(300);
    await click(inp.x, inp.y);
    wc.insertText('CWU');
    await sleep(80); key('Enter'); await sleep(200);
    wc.insertText('Client wants the upload flow reworked before the demo on Friday. Keep the old flow behind a flag until QA signs off, and loop in design for the empty states.');
    await sleep(80); key('Enter'); await sleep(200);
    for (const pt of ['Introduce an attachment feature that supports drag and drop, paste from clipboard and the file picker', 'including Excel files and PDF copies of invoices', 'Rename the "Trial Balance" section to "Bank Reconciliation" everywhere']) {
      wc.insertText(pt); await sleep(80); key('Enter'); await sleep(200);
    }
    await shot('l01-drawer');
    key('Enter');
    await sleep(5200);
    await shot('l02-desk');
    log('overflow', await evalJs(`JSON.stringify([...document.querySelectorAll('.deskslip .slip')].map((s) => {
      const p = s.querySelector('.slip__paper');
      const foot = s.querySelector('.slip__foot').getBoundingClientRect();
      const fill = s.querySelector('.slip__fill').getBoundingClientRect().height;
      return { h: s.style.height, scroll: p.scrollHeight, client: p.clientHeight, fill: Math.round(fill) };
    }))`));
    const hp = await centre('.deskslip .slip');
    wc.sendInputEvent({ type: 'mouseMove', x: hp.x, y: hp.y });
    await sleep(500);
    await shot('l03-hover');
    const cr = await centre('.printer__credit');
    await click(cr.x, cr.y);
    await sleep(800);
    await shot('l04-about');
    await sleep(500);
    app.exit(0);
    return;
  }
  if (mode === 'demo') {
    // raw frames for docs/demo.gif
    const rect = JSON.parse(process.env.SPIKED_DEMO_RECT || '{"x":380,"y":110,"width":900,"height":610}');
    const fdir = path.join(outDir, 'frames');
    fs.mkdirSync(fdir, { recursive: true });
    let recording = true;
    let n = 0;
    const times = [];
    const t0 = Date.now();
    const rec = (async () => {
      while (recording) {
        const img = await wc.capturePage(rect);
        const sz = img.getSize();
        fs.writeFileSync(path.join(fdir, `f${String(n).padStart(5, '0')}.raw`), img.toBitmap());
        times.push({ n, t: Date.now() - t0, w: sz.width, h: sz.height });
        n++;
        await sleep(15);
      }
    })();
    const type = async (txt) => { for (const ch of txt) { wc.insertText(ch); await sleep(22); } };
    await sleep(500);
    const inp = await centre('.printer__input');
    await click(inp.x, inp.y);
    await type('Call the bank');
    const h = await centre('.keycap--high');
    await click(h.x, h.y);
    await sleep(300);
    key('Enter');
    await sleep(3400);
    // a checklist slip
    const lb = await centre('.printer__listbtn');
    await click(lb.x, lb.y);
    await sleep(350);
    await click(inp.x, inp.y);
    await type('Weekly groceries');
    await sleep(80); key('Enter'); await sleep(200);
    await type('Saturday morning, before 11');
    await sleep(80); key('Enter'); await sleep(200);
    for (const pt of ['Milk', 'Eggs and bread', 'Coffee beans']) { await type(pt); await sleep(80); key('Enter'); await sleep(260); }
    await sleep(300);
    key('Enter');
    await sleep(4200);
    // tick the points one by one -> spikes itself
    for (let i = 0; i < 3; i++) {
      const pts = JSON.parse(await evalJs(`JSON.stringify([...document.querySelectorAll('.deskslip .slip__point')].map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + 30), y: Math.round(r.y + 5) }; }))`));
      await click(pts[i].x, pts[i].y);
      await sleep(850);
    }
    await sleep(2600);
    // spike the simple slip with a click
    const s1 = await centre('.deskslip', -40);
    await click(s1.x, s1.y);
    await sleep(2400);
    recording = false;
    await rec;
    fs.writeFileSync(path.join(outDir, 'frames.json'), JSON.stringify(times));
    log('demo frames', n);
    app.exit(0);
    return;
  }
  if (mode === 'checklist') {
    const lb = await centre('.printer__listbtn');
    await click(lb.x, lb.y);
    await sleep(300);
    const inp = await centre('.printer__input');
    await click(inp.x, inp.y);
    wc.insertText('Weekly grocery run');
    await sleep(80);
    key('Enter');
    await sleep(150);
    key('Enter'); // skip description
    await sleep(150);
    log('focus after header', await evalJs('document.activeElement.className'));
    for (const pt of ['Milk', 'Eggs and bread from the corner shop', 'Coffee beans']) {
      wc.insertText(pt);
      await sleep(80);
      key('Enter');
      await sleep(150);
    }
    await sleep(200);
    await shot('c01-drawer');
    key('Enter'); // empty line -> print
    await sleep(3600);
    await shot('c02-printed');
    log('slip h', await evalJs(`(() => { const s = document.querySelector('.deskslip .slip'); const p = s.querySelector('.slip__points'); const f = s.querySelector('.slip__foot'); const r = s.getBoundingClientRect(); return JSON.stringify({ slip: s.style.height, pointsScroll: p.scrollHeight, pointsClient: p.clientHeight, footBottom: f.getBoundingClientRect().bottom - r.top }); })()`));
    // click slip header -> refused
    const head = await centre('.deskslip .slip__head');
    await click(head.x, head.y);
    await sleep(250);
    await shot('c03-refused');
    // tick first point, capture the stroke mid-way
    const pts = JSON.parse(await evalJs(`JSON.stringify([...document.querySelectorAll('.deskslip .slip__point')].map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + 30), y: Math.round(r.y + 5) }; }))`));
    await click(pts[0].x, pts[0].y);
    await sleep(120);
    await shot('c04-strike-mid');
    await sleep(500);
    await click(pts[1].x, pts[1].y);
    await sleep(900);
    await shot('c05-two-done');
    // try dropping onto the spike before finishing
    const sl = await centre('.deskslip .slip__brand');
    const sp = await centre('.spike__hit');
    await drag(sl, { x: sp.x, y: sp.y - 40 }, 20);
    await sleep(200);
    await shot('c06-drop-refused');
    await sleep(900);
    log('after refused drop', await counts());
    const pts2 = JSON.parse(await evalJs(`JSON.stringify([...document.querySelectorAll('.deskslip .slip__point')].map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + 30), y: Math.round(r.y + 5) }; }))`));
    await click(pts2[2].x, pts2[2].y);
    await sleep(700);
    await shot('c07-all-done');
    await sleep(900);
    await shot('c08-auto-spike');
    await sleep(1800);
    log('after auto spike', await counts());
    const hit = await centre('.spike__base');
    await click(hit.x, hit.y - 4);
    await sleep(800);
    await shot('c09-ledger');
    await sleep(1200);
    app.exit(0);
    return;
  }
  if (mode === 'edit') {
    const inp = await centre('.printer__input');
    await click(inp.x, inp.y);
    wc.insertText('Send invoice to Rahul');
    await sleep(100); key('Enter');
    await sleep(3800);
    const sl = await centre('.deskslip .slip', -40);
    await click(sl.x, sl.y, 'right');
    await sleep(300);
    await shot('e01-menu');
    const eb = JSON.parse(await evalJs(`(() => { const b = [...document.querySelectorAll('.slipmenu button')].find((x) => x.textContent === 'Edit'); const r = b.getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()`));
    await click(eb.x, eb.y);
    await sleep(500);
    log('focus in edit', await evalJs('document.activeElement.className'));
    wc.insertText('March invoice, include GST breakup and the bank details on page 2.');
    await sleep(80); key('Enter'); await sleep(150);
    wc.insertText('Attach PDF'); await sleep(80); key('Enter'); await sleep(150);
    wc.insertText('CC accounts team'); await sleep(80); key('Enter'); await sleep(150);
    await shot('e02-editing');
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter', modifiers: ['control'] });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter', modifiers: ['control'] });
    await sleep(900);
    await shot('e03-reprinted');
    log('edited', await evalJs(`(async () => { const s = await window.spike.snapshot(); const t = s.tasks[0]; return JSON.stringify({ text: t.text, note: t.note, items: (t.items || []).map((i) => i.text) }); })()`));
    log('slip h', await evalJs(`(() => { const s = document.querySelector('.deskslip .slip'); const p = s.querySelector('.slip__paper'); return JSON.stringify({ h: s.style.height, scroll: p.scrollHeight, client: p.clientHeight }); })()`));
    // ledger open timing vs shape
    const sp = await centre('.spike__base');
    log('open ledger at', Date.now());
    await click(sp.x, sp.y - 4);
    await sleep(600);
    app.exit(0);
    return;
  }
  if (mode === 'keys') {
    wc.send('shortcuts:open');
    await sleep(900);
    await shot('k01-card');
    const rec = await centre('.shortcuts__rec');
    await click(rec.x, rec.y);
    await sleep(200);
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'K', modifiers: ['control', 'alt'] });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'K', modifiers: ['control', 'alt'] });
    await sleep(500);
    await shot('k02-recorded');
    log('after record', JSON.stringify(await evalJs('window.spike.getShortcuts()')));
    key('Escape');
    // visibility while a second instance sends --toggle (driven from the shell)
    for (let i = 0; i < 12; i++) { log('visible', i, win.isVisible()); await sleep(1000); }
    app.exit(0);
    return;
  }
  if (mode === 'displays') {
    const { screen } = require('electron');
    const ds = screen.getAllDisplays();
    log('displays', JSON.stringify(ds.map((d) => ({ id: d.id, bounds: d.bounds }))));
    log('win before', JSON.stringify(win.getBounds()));
    if (ds.length > 1) {
      global.spikedTest.moveToDisplay(ds[1].id);
      await sleep(1200);
      log('win after', JSON.stringify(win.getBounds()), await evalJs('JSON.stringify([innerWidth, innerHeight])'));
      log('printer', await evalJs(`document.querySelector('.printer').style.transform`));
      await shot('d01-second');
    }
    app.exit(0);
    return;
  }
  if (mode === 'reopen') {
    log('reopen', await counts());
    log('layout', await evalJs(`JSON.stringify({printer: document.querySelector('.printer').style.transform, spike: document.querySelector('.spike').style.transform})`));
    app.exit(0);
    return;
  }

  // type a task, pick priority and a due date, print it
  const inp = await centre('.printer__input');
  await click(inp.x, inp.y);
  await sleep(100);
  wc.insertText('Call the bank about the token');
  const h = await centre('.keycap--high');
  await click(h.x, h.y);
  await evalJs(`(() => {
    const el = document.querySelector('.printer__date');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, '2026-12-07');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(200);
  await shot('01-typed');
  log('controls', await evalJs(`(() => { const b = document.querySelector('.printer__body').getBoundingClientRect(); const p = document.querySelector('.printer__print').getBoundingClientRect(); return JSON.stringify({ bodyRight: b.right, printRight: p.right }); })()`));
  key('Enter');
  for (const t of [700, 1300, 2600]) { await sleep(t - (shot.last || 0)); shot.last = t; await shot('02-print-' + t); }
  shot.last = 0;

  // several at once
  await evalJs(`(() => {
    const input = document.querySelector('.printer__input');
    const dt = new DataTransfer();
    dt.setData('text/plain', 'Review Q4 budget sheet\\nBuy printer paper rolls\\nReply to Meera re: offsite plan and venue shortlist');
    input.focus();
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  })()`);
  await sleep(9500);
  await shot('03-desk');

  // drag the printer to the left side of the screen
  const pr = await centre('.printer__model');
  await drag(pr, { x: pr.x - 560, y: pr.y - 60 });
  await sleep(400);
  // drag the spike towards the middle
  const sp = await centre('.spike__base');
  await drag({ x: sp.x, y: sp.y - 60 }, { x: sp.x - 260, y: sp.y - 80 });
  await sleep(400);
  await shot('04-moved');

  // drag a slip somewhere else
  const s1 = await centre('.deskslip', -40);
  await drag(s1, { x: 660, y: 160 });
  await sleep(700);
  await shot('05-slip-moved');

  // drop a slip onto the spike
  const s2 = await centre('.deskslip:last-of-type', -40);
  const spNow = await centre('.spike__hit');
  await drag(s2, { x: spNow.x, y: spNow.y - 40 }, 24);
  for (const t of [150, 600, 1100]) { await sleep(t - (shot.last || 0)); shot.last = t; await shot('06-drop-spike-' + t); }
  shot.last = 0;
  await sleep(1200);

  // click a slip to spike it
  const s3 = await centre('.deskslip', -40);
  await click(s3.x, s3.y);
  for (const t of [300, 700, 1000]) { await sleep(t - (shot.last || 0)); shot.last = t; await shot('07-click-spike-' + t); }
  shot.last = 0;
  await sleep(1500);
  await shot('08-after');
  await sleep(600);
  log('settled', await counts());

  // open the ledger
  const hit = await centre('.spike__base');
  await click(hit.x, hit.y - 4);
  await sleep(800);
  await shot('09-ledger');
  log('final', await counts());
  const cb = await centre('.ledger__clear button');
  await click(cb.x, cb.y);
  await sleep(250);
  await shot('11-clear-confirm');
  const yes = await centre('.ledger__clear .danger');
  await click(yes.x, yes.y);
  await sleep(350);
  await shot('12-clearing');
  await sleep(1300);
  await shot('13-cleared');
  log('after clear', await counts());
  const hit2 = await centre('.spike__base');
  await click(hit2.x, hit2.y - 4);
  await sleep(800);
  await shot('14-ledger-archived');
  log('ledger rows', await evalJs(`JSON.stringify({ all: document.querySelectorAll('.ledger__item').length, archived: document.querySelectorAll('.ledger__item--archived').length })`));
  key('Escape');
  await sleep(500);
  await sleep(1200); // let batched position writes land
  app.exit(0);
};
