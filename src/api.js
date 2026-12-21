// window.spike comes from preload. Fallback to localStorage when running in a plain browser.

function browserFallback() {
  const KEY = 'spiked-dev';
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
  };
  let data = load() || {
    nextNumber: 1, tasks: [],
    settings: { alwaysOnTop: true, sound: true },
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ } };
  const find = (id) => data.tasks.find((t) => t.id === id);
  const listeners = new Set();
  return {
    platform: 'browser',
    snapshot: async () => ({ tasks: data.tasks, settings: data.settings }),
    createTask: async ({ text, note = null, priority = null, dueDate = null, items = null }) => {
      const t = {
        id: (crypto.randomUUID && crypto.randomUUID()) || String(Math.random()),
        number: data.nextNumber++, text: text.trim().slice(0, 160), priority, dueDate,
        createdAt: new Date().toISOString(), completedAt: null, status: 'pending',
        tilt: +(Math.random() * 2 - 1).toFixed(3),
      };
      if (note) t.note = note;
      if (items && items.length) t.items = items.map((x) => ({ id: String(Math.random()), text: x, done: false, doneAt: null }));
      data.tasks.push(t); save(); return t;
    },
    completeTask: async (id) => { const t = find(id); t.status = 'completed'; t.completedAt = new Date().toISOString(); save(); return t; },
    restoreTask: async (id) => { const t = find(id); t.status = 'pending'; t.completedAt = null; save(); return t; },
    toggleItem: async (id, itemId, done) => { const t = find(id); const i = t.items.find((x) => x.id === itemId); i.done = done; i.doneAt = done ? new Date().toISOString() : null; save(); return t; },
    updateTask: async (id, p) => {
      const t = find(id);
      if (p.text) t.text = p.text;
      if (p.note !== undefined) { if (p.note) t.note = p.note; else delete t.note; }
      if (p.priority !== undefined) t.priority = p.priority;
      if (p.dueDate !== undefined) t.dueDate = p.dueDate;
      if (p.items) {
        const old = new Map((t.items || []).map((i) => [i.id, i]));
        const items = p.items.filter((i) => i.text.trim()).map((i) => (old.get(i.id) ? { ...old.get(i.id), text: i.text } : { id: String(Math.random()), text: i.text, done: false, doneAt: null }));
        if (items.length) t.items = items; else delete t.items;
      }
      save(); return t;
    },
    clearSpike: async () => { let n = 0; data.tasks.forEach((t) => { if (t.status === 'completed') { t.status = 'archived'; t.archivedAt = new Date().toISOString(); n++; } }); save(); return n; },
    moveTask: async (id, x, y) => { const t = find(id); if (t) { t.x = x; t.y = y; save(); } return true; },
    deleteTask: async (id) => { data.tasks = data.tasks.filter((t) => t.id !== id); save(); return true; },
    setSetting: async (k, v) => { data.settings = { ...data.settings, [k]: v }; save(); listeners.forEach((f) => f(data.settings)); return data.settings; },
    onSettings: (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    onLayoutReset: () => () => {},
    onAbout: () => () => {},
    onShortcuts: () => () => {},
    getShortcuts: async () => ({ shortcuts: { toggle: 'Alt+Shift+T', display: 'Alt+Shift+M' }, defaults: { toggle: 'Alt+Shift+T', display: 'Alt+Shift+M' }, status: {}, wayland: false, command: null }),
    setShortcut: async () => ({ ok: true }),
    resetShortcuts: async () => ({}),
    pauseShortcuts: async () => true,
    copyText: async (t) => { try { await navigator.clipboard.writeText(t); } catch { /* ignore */ } return true; },
    setClickThrough: () => {},
    setShape: () => {},
    minimize: () => {},
    hide: () => {},
  };
}

export const api = window.spike || browserFallback();
export const isElectron = !!window.spike;
