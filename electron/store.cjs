// JSON store in userData. Writes go tmp -> fsync -> rename, previous copy kept as .bak.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCHEMA_VERSION = 1;

const DEFAULT_SETTINGS = {
  alwaysOnTop: true,
  sound: true,
  launchAtLogin: false,
  printerPos: null, // {x, y}
  spikePos: null, // {cx, baseY}
  displayId: null,
  shortcuts: null, // {toggle, display}, null = defaults
};

function emptyData() {
  return {
    version: SCHEMA_VERSION,
    nextNumber: 1,
    tasks: [],
    history: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

class Store {
  constructor(dir, legacyFiles = []) {
    this.dir = dir;
    this.file = path.join(dir, 'spiked-data.json');
    this.bak = this.file + '.bak';
    this.tmp = this.file + '.tmp';
    fs.mkdirSync(dir, { recursive: true });
    // import data from the old "Task Spike" builds
    if (!fs.existsSync(this.file)) {
      const old = legacyFiles.find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
      if (old) { try { fs.copyFileSync(old, this.file); } catch { /* start fresh */ } }
    }
    this.data = this._load();
    this._timer = null;
  }

  _readFile(f) {
    try {
      const raw = fs.readFileSync(f, 'utf8');
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.tasks)) return null;
      return d;
    } catch {
      return null;
    }
  }

  _load() {
    let d = this._readFile(this.file);
    if (!d) d = this._readFile(this.bak);
    if (!d) return emptyData();
    d.version = SCHEMA_VERSION;
    d.history = Array.isArray(d.history) ? d.history : [];
    d.settings = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
    const maxNo = d.tasks.reduce((m, t) => Math.max(m, t.number || 0), 0);
    d.nextNumber = Math.max(d.nextNumber || 1, maxNo + 1);
    return d;
  }

  _writeNow() {
    const json = JSON.stringify(this.data, null, 2);
    const fd = fs.openSync(this.tmp, 'w');
    try {
      fs.writeSync(fd, json);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    if (fs.existsSync(this.file)) {
      try { fs.copyFileSync(this.file, this.bak); } catch { /* ignore */ }
    }
    fs.renameSync(this.tmp, this.file);
  }

  save(immediate = true) {
    if (immediate) {
      clearTimeout(this._timer);
      this._timer = null;
      this._writeNow();
    } else {
      clearTimeout(this._timer);
      this._timer = setTimeout(() => { this._timer = null; this._writeNow(); }, 400);
    }
  }

  flush() {
    if (this._timer) { clearTimeout(this._timer); this._timer = null; this._writeNow(); }
  }

  _log(type, task) {
    this.data.history.push({ at: new Date().toISOString(), type, taskId: task.id, number: task.number, text: task.text });
    if (this.data.history.length > 5000) this.data.history.splice(0, this.data.history.length - 5000);
  }

  snapshot() {
    return { tasks: this.data.tasks, settings: this.data.settings };
  }

  create({ text, note = null, priority = null, dueDate = null, items = null }) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const desc = String(note || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!clean) throw new Error('Empty task');
    const points = Array.isArray(items)
      ? items.map((i) => String(i || '').replace(/\s+/g, ' ').trim().slice(0, 100)).filter(Boolean).slice(0, 12)
      : [];
    const task = {
      id: crypto.randomUUID(),
      number: this.data.nextNumber++,
      text: clean,
      priority: ['low', 'med', 'high'].includes(priority) ? priority : null,
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate || '') ? dueDate : null,
      createdAt: new Date().toISOString(),
      completedAt: null,
      status: 'pending',
      tilt: +(Math.random() * 2 - 1).toFixed(3),
    };
    if (desc) task.note = desc;
    if (points.length) {
      task.items = points.map((t) => ({ id: crypto.randomUUID(), text: t, done: false, doneAt: null }));
    }
    this.data.tasks.push(task);
    this._log('created', task);
    this.save();
    return task;
  }

  _find(id) {
    const t = this.data.tasks.find((x) => x.id === id);
    if (!t) throw new Error('Task not found');
    return t;
  }

  complete(id) {
    const t = this._find(id);
    if (t.status !== 'completed') {
      t.status = 'completed';
      t.completedAt = new Date().toISOString();
      this._log('completed', t);
      this.save();
    }
    return t;
  }

  restore(id) {
    const t = this._find(id);
    if (t.status !== 'pending') {
      t.status = 'pending';
      t.completedAt = null;
      this._log('restored', t);
      this.save();
    }
    return t;
  }

  toggleItem(id, itemId, done) {
    const t = this._find(id);
    const it = (t.items || []).find((i) => i.id === itemId);
    if (!it) throw new Error('Point not found');
    it.done = !!done;
    it.doneAt = it.done ? new Date().toISOString() : null;
    this.data.history.push({ at: new Date().toISOString(), type: it.done ? 'point-done' : 'point-undone', taskId: t.id, number: t.number, text: it.text });
    this.save();
    return t;
  }

  // edit a printed slip; ticked points keep their state
  update(id, patch) {
    const t = this._find(id);
    const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
    if (patch.text !== undefined) {
      const text = clean(patch.text, 160);
      if (text) t.text = text;
    }
    if (patch.note !== undefined) {
      const note = clean(patch.note, 600);
      if (note) t.note = note; else delete t.note;
    }
    if (patch.priority !== undefined) t.priority = ['low', 'med', 'high'].includes(patch.priority) ? patch.priority : null;
    if (patch.dueDate !== undefined) t.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(patch.dueDate || '') ? patch.dueDate : null;
    if (Array.isArray(patch.items)) {
      const old = new Map((t.items || []).map((i) => [i.id, i]));
      const items = patch.items
        .map((i) => ({ id: i.id, text: clean(i.text, 100) }))
        .filter((i) => i.text)
        .slice(0, 12)
        .map((i) => {
          const prev = i.id && old.get(i.id);
          return prev ? { ...prev, text: i.text } : { id: crypto.randomUUID(), text: i.text, done: false, doneAt: null };
        });
      if (items.length) t.items = items; else delete t.items;
    }
    this._log('edited', t);
    this.save();
    return t;
  }

  // take everything off the spike; tasks stay in the ledger as archived
  clearSpike() {
    const at = new Date().toISOString();
    let n = 0;
    for (const t of this.data.tasks) {
      if (t.status === 'completed') { t.status = 'archived'; t.archivedAt = at; n++; }
    }
    if (n) {
      this.data.history.push({ at, type: 'spike-cleared', count: n });
      this.save();
    }
    return n;
  }

  move(id, x, y) {
    const t = this._find(id);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      t.x = Math.round(x);
      t.y = Math.round(y);
      this.save(false);
    }
    return true;
  }

  remove(id) {
    const t = this._find(id);
    this.data.tasks = this.data.tasks.filter((x) => x.id !== id);
    this._log('deleted', t);
    this.save();
    return true;
  }

  getSettings() { return this.data.settings; }

  setSettings(patch, immediate = true) {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save(immediate);
    return this.data.settings;
  }
}

module.exports = { Store };
