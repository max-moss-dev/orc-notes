// Orc standalone runtime: lets a page written for Orc run in a plain browser.
(() => {
  if (window.orc) return;
  const KEY = 'orc.web.notes';
  const DEFAULTS = {"islandOverLimitDisplay":"alternate","islandOvertimeSeconds":5,"islandShowProgress":true,"islandTotalSeconds":25,"scheduleLeadMinutes":10,"scheduleNotify":true,"scheduleSound":"chime","taskWarningMinutes":5};
  const read = (name, fallback) => { try { const v = localStorage.getItem(KEY + '.' + name); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } };
  const write = (name, value) => { try { localStorage.setItem(KEY + '.' + name, JSON.stringify(value)); } catch {} };
  const unavailable = name => Promise.reject(Object.assign(new Error(name + ' is not available on the web'), { code: 'unavailable_on_target' }));
  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement('textarea');
      area.value = text; document.body.appendChild(area); area.select();
      document.execCommand('copy'); area.remove();
    }
    return { ok: true };
  };
  const local = {
    getCapabilities: () => ({ permissions: [], device: 'web', standalone: true }),
    getAppState: () => ({ values: read('state', {}) }),
    setAppState: p => { write('state', (p && p.values) || {}); return { ok: true }; },
    copyToClipboard: p => copyText(String((p && p.text) ?? '')),
    openURL: p => { window.open(p.url, '_blank', 'noopener'); return { ok: true }; },
    notify: async p => {
      try {
        if ('Notification' in window) {
          if (Notification.permission === 'default') await Notification.requestPermission();
          if (Notification.permission === 'granted') new Notification(p.title || '', { body: p.body || '' });
        }
      } catch {}
      return { ok: true };
    },
    getClipboardHistory: () => ({ items: [], changeCount: 0 }),
  };
  const invoke = (method, params = {}) => local[method]
    ? Promise.resolve().then(() => local[method](params))
    : unavailable(method);
  const listeners = new Set();
  const values = Object.assign({}, DEFAULTS, read('settings', {}));
  const zone = name => ({
    zone: name,
    update: () => Promise.resolve({ ok: true }),
    end: () => Promise.resolve({ ok: true }),
    resize: () => Promise.resolve({ ok: true }),
    post: () => Promise.resolve({ ok: true }),
    on: () => () => {},
  });
  const orc = {
    environment: { kind: 'runtimeWeb', version: 1, device: 'web', surface: 'main', standalone: true, permissions: [] },
    invoke,
    subscribe(method, callback, onError = console.error, interval = 3000) {
      let stopped = false;
      const tick = async () => { try { const v = await invoke(method); if (!stopped) callback(v); } catch (e) { if (!stopped) onError(e); } };
      const timer = setInterval(tick, Math.max(1000, interval));
      window.addEventListener('pagehide', () => { stopped = true; clearInterval(timer); }, { once: true });
      tick();
      return () => { stopped = true; clearInterval(timer); };
    },
    settings: {
      values,
      get: id => values[id],
      all: () => Object.assign({}, values),
      set(id, value) {
        values[id] = value; write('settings', values);
        for (const cb of listeners) { try { cb(id, value, Object.assign({}, values)); } catch (e) { console.error(e); } }
        return Promise.resolve({ ok: true });
      },
      on(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    },
    tools: { handlers: {}, register(name, handler) { this.handlers[name] = handler; } },
    surfaces: { list: () => Promise.resolve([]), post: () => Promise.resolve({ ok: true }), on: () => () => {} },
    surface: zone,
    get island() { return zone('island'); },
    app: { open: () => Promise.resolve({ ok: true }) },
    web: new Proxy({}, { get: () => () => unavailable('web') }),
    media: new Proxy({}, { get: () => () => unavailable('media') }),
    ai: { generateImage: () => unavailable('generateImage') },
    backend: {
      fetch: () => unavailable('backend'),
      status: () => Promise.resolve({ running: false, state: 'unavailable' }),
      logs: () => Promise.resolve({ lines: [] }),
      restart: () => unavailable('backend'),
    },
  };
  for (const name of ['getCapabilities', 'getAppState', 'setAppState', 'copyToClipboard', 'openURL', 'notify',
    'getStorageUsage', 'scanStorageFolders', 'getCPUUsage', 'getMemoryUsage', 'getActiveApps', 'getAppIcon',
    'performActiveAppAction', 'createTask', 'listTasks', 'getTask', 'appendTask', 'runTerminalCommand',
    'startTerminalSession', 'listTerminalSessions', 'readTerminalSession', 'sendTerminalInput', 'stopTerminalSession', 'reloadApps']) {
    orc[name] = (params = {}) => invoke(name, params);
  }
  orc.notify = (titleOrParams, body) => invoke('notify', typeof titleOrParams === 'string' ? { title: titleOrParams, body: body || '' } : titleOrParams);
  window.orc = orc;
})();