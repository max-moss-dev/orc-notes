window.App = window.App || {};
/* Scheduled to-dos. Loaded by the main page and by island.html.
   - The main page publishes every scheduled, open to-do to localStorage ('notes.schedule.items').
   - One page runs the reminders: the island page while the island is on (it stays loaded without the Notes tab),
     otherwise the main page. Shown, snoozed, dismissed and notified state lives in localStorage too, so the two pages
     never repeat each other.
   - Within the lead time (10 minutes by default) a to-do waits in the notch with Start and "In 5 min"; a notification
     goes out at its own lead time. Both are set per to-do in the Schedule dialog; defaults are app settings. */
(function () {
  var A = App, orc = window.orc || {}, settings = orc.settings, island = orc.island;
  var ITEMS = 'notes.schedule.items', STATE = 'notes.schedule.state', BEAT = 'notes.schedule.islandBeat';
  var START = 'notes.schedule.start', GRACE = 15 * 60000, SNOOZE = 5 * 60000;
  var onIsland = !!(orc.environment && orc.environment.surface === 'island');

  function read(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function setting(id, fallback) {
    var v = settings && settings.get ? settings.get(id) : null;
    if (v == null) return fallback;
    if (typeof fallback === 'number') { var n = Number(v); return isFinite(n) ? n : fallback; }
    return v;
  }
  function two(n) { return n < 10 ? '0' + n : '' + n; }

  /* The to-do's schedule with the app defaults filled in, or null. */
  function of(b) {
    var s = b && b.schedule;
    if (!s || !isFinite(Number(s.at)) || !Number(s.at)) return null;
    var lead = s.lead == null ? setting('scheduleLeadMinutes', 10) : Number(s.lead);
    var notify = s.notify == null ? setting('scheduleNotify', true) !== false : !!s.notify;
    var notifyLead = s.notifyLead == null ? setting('scheduleNotifyMinutes', 10) : Number(s.notifyLead);
    return { at: Number(s.at), lead: Math.max(0, lead || 0), notify: notify, notifyLead: Math.max(0, notifyLead || 0) };
  }
  function clock(at) { var d = new Date(at); return two(d.getHours()) + ':' + two(d.getMinutes()); }
  /* "Today 14:30", "Tomorrow 9:00", "Mon 12 Nov 9:00". */
  function when(at, now) {
    var d = new Date(at), today = new Date(now == null ? Date.now() : now); today.setHours(0, 0, 0, 0);
    var day = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - today) / 86400000);
    var label = day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : day === -1 ? 'Yesterday'
      : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
    return label + ' ' + clock(at);
  }
  function inMinutes(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  }
  A.schedule = { of: of, when: when, clock: clock, inMinutes: inMinutes, itemsKey: ITEMS };

  /* ---------- Main page: publish the list ---------- */
  if (!onIsland && A.store) {
    var lastItems = '';
    A.schedule.publish = function () {
      if (!A.store.loaded) return;
      var list = [];
      A.store.pages.forEach(function (page) {
        page.blocks.forEach(function (b) {
          if (b.type !== 'todo' || b.checked) return;
          var s = of(b); if (!s) return;
          var icon = b.todoIcon || null;
          list.push({ key: b.id + ':' + s.at, blockId: b.id, pageId: page.id, page: (page.title || '').trim() || 'Untitled',
            text: (b.text || '').trim() || 'To-do', at: s.at, lead: s.lead, notify: s.notify, notifyLead: s.notifyLead,
            running: !!b.startedAt, sf: icon && icon.sf || '', image: icon && icon.image || '' });
        });
      });
      list.sort(function (x, y) { return x.at - y.at; });
      var text = JSON.stringify(list);
      if (text !== lastItems) { lastItems = text; write(ITEMS, list); tick(); }
    };
    var frame = null;
    A.subscribe(function () { if (frame) return; frame = setTimeout(function () { frame = null; A.schedule.publish(); }, 300); });
  }

  /* ---------- Reminders (one page at a time) ---------- */
  function leader() {
    if (onIsland) return true;
    var beat = Number(localStorage.getItem(BEAT)) || 0;
    return Date.now() - beat > 20000;
  }
  var shown = {};
  function content(item, now) {
    var started = now >= item.at;
    var c = { id: 'soon-' + item.blockId, level: 'attention', title: item.text,
      subtitle: (started ? 'Was due at ' : 'Starts at ') + clock(item.at) + ' · ' + item.page,
      icon: item.sf || 'calendar.badge.clock', tint: started ? '#E34D43' : '#E8952F',
      actions: [{ id: 'schedule-start', title: 'Start', icon: 'play.fill', open: true },
                { id: 'schedule-snooze', title: 'In 5 min', icon: 'clock.arrow.circlepath' }] };
    if (!started) c.endsAt = item.at; else c.trailing = 'Now';
    if (item.image) c.image = item.image;
    return c;
  }
  function tick() {
    if (!leader()) return;
    var now = Date.now(), items = read(ITEMS, []), state = read(STATE, { sent: {}, snooze: {}, dismissed: {} }), changed = false, want = {};
    items.forEach(function (item) {
      var key = item.key, open = !item.running && now < item.at + GRACE;
      if (!open) return;
      if (item.notify && !state.sent[key] && now >= item.at - item.notifyLead * 60000) {
        state.sent[key] = now; changed = true;
        if (orc.notify) Promise.resolve(orc.notify({ title: item.text, body: (now >= item.at ? 'Due now' : 'Starts in ' + inMinutes(item.at - now) + ' at ' + clock(item.at)) + ' · ' + item.page })).catch(function () {});
      }
      if (state.dismissed[key] || (state.snooze[key] && now < state.snooze[key])) return;
      if (now >= item.at - item.lead * 60000) want['soon-' + item.blockId] = content(item, now);
    });
    /* Forget state for to-dos long gone. */
    Object.keys(state.sent).forEach(function (k) { var at = Number(k.split(':')[1]); if (at && now - at > 86400000) { delete state.sent[k]; delete state.snooze[k]; delete state.dismissed[k]; changed = true; } });
    if (changed) write(STATE, state);
    if (!island) return;
    Object.keys(want).forEach(function (id) {
      var text = JSON.stringify(want[id]);
      if (shown[id] === text) return;
      shown[id] = text;
      Promise.resolve(island.update(want[id])).catch(function () {});
    });
    Object.keys(shown).forEach(function (id) {
      if (want[id]) return;
      delete shown[id];
      Promise.resolve(island.end(id)).catch(function () {});
    });
  }
  A.schedule.tick = tick;
  function keyFor(activity) {
    var id = String(activity || '').replace(/^soon-/, ''), items = read(ITEMS, []);
    var item = items.find(function (x) { return x.blockId === id; });
    return item ? item.key : '';
  }
  function remember(kind, key, value) {
    if (!key) return;
    var state = read(STATE, { sent: {}, snooze: {}, dismissed: {} });
    state[kind][key] = value; write(STATE, state); tick();
  }
  if (island && island.on) Promise.resolve(island.on('action', function (event) {
    var activity = event && event.activity;
    if (!activity || String(activity).indexOf('soon-') !== 0) return;
    var key = keyFor(activity);
    if (event.id === 'schedule-snooze') remember('snooze', key, Date.now() + SNOOZE);
    else if (event.id === 'dismiss') remember('dismissed', key, 1);
    /* Start is left as a request, so a Notes tab that is still loading picks it up too. */
    else if (event.id === 'schedule-start') { write(START, { blockId: String(activity).slice(5), at: Date.now() }); takeStart(); }
  })).catch(function () {});

  function takeStart() {
    if (onIsland || !A.schedule.start || !A.store || !A.store.loaded) return;
    var request = read(START, null);
    if (!request || Date.now() - request.at > 60000) return;
    localStorage.removeItem(START);
    A.schedule.start(request.blockId);
  }
  A.schedule.takeStart = takeStart;
  if (!onIsland) window.addEventListener('pagehide', function () {
    if (!island) return;
    Object.keys(shown).forEach(function (id) { Promise.resolve(island.end(id)).catch(function () {}); });
    shown = {};
  });
  if (onIsland) {
    var beat = function () { localStorage.setItem(BEAT, String(Date.now())); };
    beat(); setInterval(beat, 5000);
    window.addEventListener('pagehide', function () { localStorage.removeItem(BEAT); });
  }
  window.addEventListener('storage', function (e) { if (e.key === ITEMS || e.key === STATE) tick(); if (e.key === START) takeStart(); });
  setInterval(tick, 15000);
  setTimeout(tick, 1500);
})();
