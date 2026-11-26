window.App = window.App || {};
/* Scheduled to-dos. Loaded by the main page and by island.html.
   - The main page publishes every scheduled, open to-do to localStorage ('notes.schedule.items').
   - One page runs the reminders: the island page while the island is on (it stays loaded without the Notes tab),
     otherwise the main page. Snoozed, dismissed, rung and notified state lives in localStorage too, so the two pages
     never repeat each other.
   - Within the lead time (10 minutes by default) the to-do shows in the notch as "Next" with a countdown. At its start
     it turns into an alarm: the island opens and glows, the to-do's sound rings for up to a minute, and a notification
     goes out (useful when the island is off). Start, "In 5 min", Silence and the close button answer it. */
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
    var sound = s.sound || setting('scheduleSound', 'chime') || 'chime';
    return { at: Number(s.at), lead: Math.max(0, lead || 0), notify: notify, sound: sound };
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
            text: (b.text || '').trim() || 'To-do', at: s.at, lead: s.lead, notify: s.notify, sound: s.sound,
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
  var shown = {}, ringing = null;
  /* Before the start: "Next" with a countdown. At the start: an alarm that opens the island and rings. */
  function content(item, now) {
    var due = now >= item.at;
    var c = { id: 'soon-' + item.blockId, title: item.text, icon: item.sf || (due ? 'alarm.fill' : 'calendar.badge.clock') };
    if (!due) {
      c.subtitle = 'Next at ' + clock(item.at) + ' · ' + item.page;
      c.endsAt = item.at; c.tint = '#8B7CF6';
      c.actions = [{ id: 'schedule-start', title: 'Start now', icon: 'play.fill', open: true }];
    } else {
      c.level = 'attention'; c.alarm = true; c.tint = '#E34D43'; c.trailing = 'Now';
      c.subtitle = 'Starts now · ' + clock(item.at) + ' · ' + item.page;
      c.actions = [{ id: 'schedule-start', title: 'Start', icon: 'play.fill', open: true },
                   { id: 'schedule-snooze', title: 'In 5 min', icon: 'clock.arrow.circlepath' },
                   { id: 'schedule-silence', title: 'Silence', icon: 'speaker.slash.fill' }];
    }
    if (item.image) c.image = item.image;
    return c;
  }
  function stopRinging(key) {
    if (!ringing || (key && ringing.key !== key)) return;
    ringing.stop(); ringing = null;
  }
  function ring(item) {
    if (ringing && ringing.key === item.key) return;
    stopRinging();
    if (!A.sounds) return;
    ringing = { key: item.key, stop: A.sounds.play(item.sound, { loop: true, limit: 60 }) };
  }
  function tick() {
    if (!leader()) { stopRinging(); return; }
    var now = Date.now(), items = read(ITEMS, []), state = read(STATE, {}), changed = false, want = {}, alarm = null;
    ['sent', 'snooze', 'dismissed', 'rang'].forEach(function (k) { if (!state[k]) state[k] = {}; });
    items.forEach(function (item) {
      var key = item.key;
      if (item.running || now >= item.at + GRACE) return;
      if (state.dismissed[key] || (state.snooze[key] && now < state.snooze[key])) return;
      var due = now >= item.at;
      if (!due && now < item.at - item.lead * 60000) return;
      want['soon-' + item.blockId] = content(item, now);
      if (!due) return;
      if (!alarm) alarm = item;
      /* Without the island the notification is the only alarm, so it goes out at the start, once. */
      if (item.notify && !state.sent[key]) {
        state.sent[key] = now; changed = true;
        if (orc.notify) Promise.resolve(orc.notify({ title: item.text, body: 'Starts now · ' + clock(item.at) + ' · ' + item.page })).catch(function () {});
      }
    });
    if (alarm && !state.rang[alarm.key]) { state.rang[alarm.key] = now; changed = true; ring(alarm); }
    if (!alarm || (ringing && ringing.key !== alarm.key)) stopRinging();
    Object.keys(state.rang).forEach(function (k) {
      var at = Number(k.split(':')[1]);
      if (at && now - at > 86400000) { ['sent', 'snooze', 'dismissed', 'rang'].forEach(function (s) { delete state[s][k]; }); changed = true; }
    });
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
    var state = read(STATE, {});
    ['sent', 'snooze', 'dismissed', 'rang'].forEach(function (k) { if (!state[k]) state[k] = {}; });
    state[kind][key] = value;
    /* A snoozed alarm rings again when it comes back. */
    if (kind === 'snooze') delete state.rang[key];
    write(STATE, state); stopRinging(key); tick();
  }
  if (island && island.on) Promise.resolve(island.on('action', function (event) {
    var activity = event && event.activity;
    if (!activity || String(activity).indexOf('soon-') !== 0) return;
    var key = keyFor(activity);
    if (event.id === 'schedule-snooze') remember('snooze', key, Date.now() + SNOOZE);
    else if (event.id === 'schedule-silence') stopRinging(key);
    else if (event.id === 'dismiss') remember('dismissed', key, 1);
    /* Start is left as a request, so a Notes tab that is still loading picks it up too. */
    else if (event.id === 'schedule-start') { stopRinging(key); write(START, { blockId: String(activity).slice(5), at: Date.now() }); takeStart(); }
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
