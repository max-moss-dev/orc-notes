window.App = window.App || {};
/* Productive through Orc's connector (Settings → Connectors). Orc holds the token; this file only calls
   window.orc.connections. Three jobs:
   1. sync(): open tasks assigned to me land on the "Productive" page, one heading per project.
   2. While a Productive to-do's timer runs in Notes, a Productive timer runs too (same time entry per day),
      and a not-started task moves to the workflow's first "started" status.
   3. A timer started elsewhere in Productive shows in the island as its own activity. */
(function () {
  var A = App, S = A.store, C = window.orc && window.orc.connections;
  var P = A.productive = { available: !!C, syncing: false, error: '', lastSync: 0, sync: function () { return Promise.resolve(); } };
  if (!C) return;
  var ID = 'productive', LINK_KEY = 'notes.productive.timer', ENTRY_KEY = 'notes.productive.entries';
  var me = null, startedStatus = {}, queue = Promise.resolve(), linked = load(LINK_KEY, null), entries = load(ENTRY_KEY, {});
  var mirrorKey = '', mirrorTimer = null;

  function load(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function today() { var d = new Date(); function p(n) { return n < 10 ? '0' + n : '' + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function rel(item, name) { var r = item && item.relationships && item.relationships[name]; return (r && r.data) || null; }
  function index(list) { var m = {}; (list || []).forEach(function (x) { m[x.type + ':' + x.id] = x; }); return m; }
  function ref(type, id) { return { data: { type: type, id: String(id) } }; }

  function req(options) {
    return C.request(ID, options).then(function (r) {
      if (r.ok) return r.body;
      var e = r.body && r.body.errors && r.body.errors[0];
      throw new Error('Productive: ' + ((e && (e.detail || e.title)) || ('HTTP ' + r.status)));
    });
  }
  function who() {
    if (me) return Promise.resolve(me);
    return C.status(ID).then(function (s) {
      if (!s.connected) throw new Error('Connect Productive in Orc Settings → Connectors.');
      if (!s.personId) throw new Error('Productive did not say who you are. Reconnect it in Orc Settings → Connectors.');
      me = s; return s;
    });
  }
  function fail(error) { P.error = error.message || String(error); A.setStatus(P.error, true); }
  function serial(job) { queue = queue.then(job).catch(fail); return queue; }

  /* 1. Import */
  function fetchTasks(person) {
    var all = [], included = [];
    function page(n) {
      return req({ path: '/tasks', query: { 'filter[assignee_id]': person, 'filter[status]': 1, include: 'project,workflow_status,task_list', 'page[size]': 100, 'page[number]': n } })
        .then(function (body) {
          all = all.concat(body.data || []); included = included.concat(body.included || []);
          var total = body.meta && body.meta.total_pages;
          return total && n < total && n < 5 ? page(n + 1) : { tasks: all, included: index(included) };
        });
    }
    return page(1);
  }
  function subtreeEnd(blocks, i) {
    var ids = {}; ids[blocks[i].id] = true;
    var j = i + 1;
    while (j < blocks.length && blocks[j].parentId && ids[blocks[j].parentId]) { ids[blocks[j].id] = true; j++; }
    return j;
  }
  function meta(task, inc, old) {
    var ws = rel(task, 'workflow_status'), status = ws && inc['workflow_statuses:' + ws.id], project = rel(task, 'project'), service = rel(task, 'service');
    var list = rel(task, 'task_list'), listItem = list && inc['task_lists:' + list.id], a = task.attributes || {};
    return {
      id: task.id, number: a.task_number || '', projectId: project ? project.id : 'none', serviceId: service ? service.id : '',
      statusId: ws ? ws.id : '', status: status ? status.attributes.name : '', category: status ? Number(status.attributes.category_id) || 0 : 0,
      workflowId: (rel(status, 'workflow') || {}).id || (old && old.workflowId) || '',
      due: a.due_date || '', estimate: Number(a.initial_estimate) || 0, worked: Number(a.worked_time) || 0,
      list: listItem ? listItem.attributes.name : '', url: (old && old.url) || ''
    };
  }
  function minutes(n) { var h = Math.floor(n / 60), m = n % 60; return h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m + 'm'; }
  /* One short line under the to-do: number, status, due date, time and list. */
  P.line = function (m) {
    if (!m) return '';
    var out = ['Productive'];
    if (m.number) out.push('#' + m.number);
    if (m.status) out.push(m.status);
    if (m.due) {
      var d = new Date(m.due + 'T00:00:00'), late = d.getTime() < new Date().setHours(0, 0, 0, 0);
      out.push((late ? 'Overdue ' : 'Due ') + d.toLocaleDateString([], { day: 'numeric', month: 'short' }));
    }
    if (m.estimate || m.worked) out.push(minutes(m.worked) + (m.estimate ? ' of ' + minutes(m.estimate) : ' tracked'));
    if (m.list) out.push(m.list);
    return out.join(' · ') + '  ↗';
  };
  P.late = function (m) { return !!(m && m.due && new Date(m.due + 'T00:00:00').getTime() < new Date().setHours(0, 0, 0, 0)); };
  /* The task's estimate in Productive is the to-do's time limit, until the user sets their own in Notes. */
  function limitFrom(b) {
    var ms = (b.productive.estimate || 0) * 60000, own = b.productiveLimit || 0;
    if (b.timeLimitMs && b.timeLimitMs !== own) return;
    if (ms > 0) { b.timeLimitMs = ms; b.productiveLimit = ms; }
    else if (own) { delete b.timeLimitMs; delete b.productiveLimit; }
  }
  function apply(result) {
    var page = S.pages.find(function (p) { return p.productive; });
    if (!page) { page = A.act.newPage('Productive', [A.blk('p', '')]); page.productive = true; page.blocks = []; }
    var blocks = page.blocks, open = {}, added = 0, closed = 0;
    result.tasks.forEach(function (t) { open[t.id] = t; });
    blocks.forEach(function (b) {
      if (!b.productive) return;
      var t = open[b.productive.id];
      if (t) { b.text = t.attributes.title; b.productive = meta(t, result.included, b.productive); limitFrom(b); delete open[t.id]; }
      else if (!b.checked && !b.startedAt) { b.checked = true; b.productive.status = 'Closed or reassigned'; closed++; }
    });
    result.tasks.slice().sort(function (x, y) {
      var dx = x.attributes.due_date || '9999', dy = y.attributes.due_date || '9999';
      return dx < dy ? -1 : dx > dy ? 1 : (Number(x.attributes.task_number) || 0) - (Number(y.attributes.task_number) || 0);
    }).forEach(function (t) {
      if (!open[t.id]) return;
      var m = meta(t, result.included), project = result.included['projects:' + m.projectId];
      var at = -1;
      blocks.forEach(function (b, i) { if (b.productiveProject === m.projectId || (b.productive && b.productive.projectId === m.projectId)) at = i; });
      if (at < 0) {
        var head = A.blk('h2', project ? project.attributes.name : 'No project'); head.productiveProject = m.projectId;
        blocks.push(head); at = blocks.length - 1;
      }
      var b = A.blk('todo', t.attributes.title); b.productive = m; limitFrom(b);
      blocks.splice(subtreeEnd(blocks, at), 0, b); added++;
    });
    if (!blocks.length) blocks.push(A.blk('p', 'No open Productive tasks are assigned to you.'));
    A.act.touch(page);
    return { page: page, added: added, closed: closed, total: result.tasks.length };
  }

  /* 0. Link: a pasted Productive task URL becomes a to-do tied to that task. */
  P.taskId = function (text) {
    var t = String(text || '').trim();
    if (/\s/.test(t)) return null;
    try {
      var u = new URL(t);
      if (!/(^|\.)productive\.io$/i.test(u.hostname)) return null;
      var m = u.pathname.match(/\/tasks?\/(\d+)(?:\/|$)/);
      return m ? m[1] : null;
    } catch (e) { return null; }
  };
  function fetchTask(id) {
    return req({ path: '/tasks/' + id, query: { include: 'project,workflow_status,task_list' } }).then(function (body) {
      return { task: body.data, inc: index(body.included) };
    });
  }
  function fill(b, got) {
    b.text = got.task.attributes.title; b.rev = (b.rev || 0) + 1;
    b.productive = meta(got.task, got.inc, b.productive); limitFrom(b);
  }
  /* Called after the to-do is inserted with { id }: loads the task and fills in title, status, estimate. */
  P.attach = function (page, block) {
    var id = block.productive && block.productive.id;
    if (!id) return Promise.resolve();
    return serial(function () {
      return fetchTask(id).then(function (got) { fill(block, got); begin(); A.setStatus('Linked Productive task #' + (got.task.attributes.task_number || id) + '.'); A.act.touch(page); })
        .catch(function (e) { block.text = 'Productive task ' + id; block.rev = (block.rev || 0) + 1; block.productive.status = 'Could not load'; A.act.touch(page); throw e; });
    });
  };
  /* Keeps linked to-dos current (title, status, estimate) when the app comes back into focus. */
  var refreshedAt = 0;
  function refreshLinked() {
    if (Date.now() - refreshedAt < 60000) return;
    var ids = {}, blocks = [];
    S.pages.forEach(function (pg) { pg.blocks.forEach(function (b) { if (b.type === 'todo' && b.productive && b.productive.id && !b.checked) { ids[b.productive.id] = 1; blocks.push([pg, b]); } }); });
    var list = Object.keys(ids).slice(0, 50);
    if (!list.length) return;
    refreshedAt = Date.now();
    serial(function () {
      return req({ path: '/tasks', query: { 'filter[id]': list.join(','), include: 'project,workflow_status,task_list', 'page[size]': 50 } }).then(function (body) {
        var inc = index(body.included), by = {}; (body.data || []).forEach(function (t) { by[t.id] = t; });
        blocks.forEach(function (x) { var t = by[x[1].productive.id]; if (t && !x[1].startedAt) { fill(x[1], { task: t, inc: inc }); A.act.touch(x[0]); } });
      });
    });
  }
  P.sync = function () {
    if (P.syncing) return queue;
    P.syncing = true; P.error = ''; A.setStatus('Syncing Productive…'); A.emit();
    return serial(function () {
      return who().then(function (s) { return fetchTasks(s.personId); }).then(function (result) {
        var r = apply(result); P.lastSync = Date.now(); begin();
        A.setStatus('Productive: ' + r.total + ' open tasks' + (r.added ? ', ' + r.added + ' new' : '') + (r.closed ? ', ' + r.closed + ' closed' : '') + '.');
        return { open: r.total, added: r.added, closed: r.closed, pageId: r.page.id };
      });
    }).finally(function () { P.syncing = false; A.emit(); });
  };

  /* 2. Notes timer drives a Productive timer */
  function markStarted(m) {
    if (m.category !== 1 || !m.workflowId) return Promise.resolve();
    var cached = startedStatus[m.workflowId];
    var find = cached ? Promise.resolve(cached) : req({ path: '/workflow_statuses', query: { 'filter[workflow_id]': m.workflowId, 'page[size]': 50 } }).then(function (body) {
      var started = (body.data || []).filter(function (s) { return Number(s.attributes.category_id) === 2; })
        .sort(function (a, b) { return (a.attributes.position || 0) - (b.attributes.position || 0); })[0];
      startedStatus[m.workflowId] = started ? { id: started.id, name: started.attributes.name } : { id: '' };
      return startedStatus[m.workflowId];
    });
    return find.then(function (s) {
      if (!s.id) return;
      return req({ method: 'PATCH', path: '/tasks/' + m.id, body: { data: { type: 'tasks', id: m.id, relationships: { workflow_status: ref('workflow_statuses', s.id) } } } })
        .then(function () { m.statusId = s.id; m.status = s.name; m.category = 2; });
    });
  }
  function startFor(block) {
    var m = block.productive;
    return findService(m).then(function () {
      if (!m.serviceId) { A.setStatus('Productive task #' + (m.number || m.id) + ' has no service (budget line) and none was found for you in its project, so the timer runs in Notes only.', true); return { blockId: block.id }; }
      return startReal(block, m);
    });
  }
  /* A task without a service needs one to log time on. Order: remembered for the project, the service of my latest time
     entry on this task, my latest entry on any service of the project, else the only service I can track on. */
  var picked = load('notes.productive.services', {});
  function findService(m) {
    if (m.serviceId) return Promise.resolve();
    if (picked[m.projectId]) { m.serviceId = picked[m.projectId]; return Promise.resolve(); }
    return who().then(function (me) {
      var latest = function (filter) {
        var q = { 'filter[person_id]': me.personId, sort: '-date', 'page[size]': 1, include: 'service' };
        Object.keys(filter).forEach(function (k) { q[k] = filter[k]; });
        return req({ path: '/time_entries', query: q }).then(function (body) {
          var r = rel((body.data || [])[0], 'service'); return r ? r.id : '';
        }).catch(function () { return ''; });
      };
      return latest({ 'filter[task_id]': m.id }).then(function (id) {
        if (id) return id;
        return req({ path: '/services', query: { 'filter[project_id]': m.projectId, 'filter[person_id]': me.personId, 'page[size]': 100 } }).then(function (body) {
          var ids = (body.data || []).map(function (x) { return x.id; });
          if (!ids.length) return '';
          return latest({ 'filter[service_id]': ids.join(',') }).then(function (id) { return id || (ids.length === 1 ? ids[0] : ''); });
        }).catch(function () { return ''; });
      });
    }).then(function (id) {
      if (id) { m.serviceId = id; picked[m.projectId] = id; store('notes.productive.services', picked); }
    });
  }
  function startReal(block, m) {
    return who().then(function (s) {
      var key = block.id + ':' + today(), entry = entries[key];
      var makeEntry = entry ? Promise.resolve(entry) : req({ method: 'POST', path: '/time_entries', body: { data: { type: 'time_entries',
        attributes: { date: today(), time: 0 },
        relationships: { person: ref('people', s.personId), service: ref('services', m.serviceId), task: ref('tasks', m.id) } } } })
        .then(function (body) {
          var keep = {}, day = ':' + today();
          Object.keys(entries).forEach(function (k) { if (k.slice(-day.length) === day) keep[k] = entries[k]; });
          keep[key] = body.data.id; entries = keep; store(ENTRY_KEY, entries); return body.data.id;
        });
      return makeEntry.then(function (entryId) {
        return req({ path: '/time_entries/' + entryId }).catch(function () { return null; }).then(function (entry) {
          var base = entry && entry.data ? (Number(entry.data.attributes.time) || 0) * 60000 : 0;
          return req({ method: 'POST', path: '/timers', body: { data: { type: 'timers', relationships: { time_entry: ref('time_entries', entryId) } } } })
            .then(function (body) { return { body: body, base: base }; });
        });
      }).then(function (made) {
        return markStarted(m).catch(fail).then(function () {
          var at = Date.parse(made.body.data.attributes.started_at) || Date.now();
          return { blockId: block.id, timerId: made.body.data.id, at: Date.now(), startedAt: at, baseMs: made.base };
        });
      });
    });
  }
  function stopTimer(id) {
    function verify() {
      return req({ path: '/timers/' + id }).then(function (body) {
        if (body.data && !body.data.attributes.stopped_at) throw new Error('Productive did not stop the timer.');
      }).catch(function (e) { if (!/HTTP 404|not found/i.test(e.message)) throw e; });
    }
    return req({ method: 'PATCH', path: '/timers/' + id + '/stop' }).catch(function (e) {
      if (!/HTTP 404|not found|already|stopped/i.test(e.message)) throw e;
    }).then(verify);
  }
  /* One retry: a stop that fails silently leaves a timer running all day. */
  function stop(link) {
    if (!link || !link.timerId) return Promise.resolve();
    return stopTimer(link.timerId).catch(function () { return stopTimer(link.timerId); });
  }
  function running() {
    var cur = A.store.loaded && A.taskPauses.current();
    return cur && cur.block.startedAt && cur.block.productive ? cur.block : null;
  }
  function follow() {
    var block = running(), want = block ? block.id : null;
    if (want === (linked && linked.blockId)) return;
    var from = linked;
    linked = want ? { blockId: want, pending: true } : null;
    serial(function () {
      return stop(from).then(function () { return block ? startFor(block) : null; }).then(function (link) {
        if (link && linked && linked.blockId === link.blockId) linked = link;
        else if (link && link.timerId) return stop(link); /* the task was stopped or changed while the timer started */
        store(LINK_KEY, linked); mirror();
      });
    });
  }

  /* 3. Productive timer started elsewhere, shown in the island and on the island page */
  var failures = 0;
  function two(n) { return n < 10 ? '0' + n : '' + n; }
  P.live = null;
  /* Productive's own count for the task today: time already logged on the entry plus the running timer. */
  P.logged = function (block, now) {
    if (!linked || !linked.timerId || !block || linked.blockId !== block.id || !linked.startedAt) return null;
    return (linked.baseMs || 0) + Math.max(0, (now || Date.now()) - linked.startedAt);
  };
  P.format = function (ms) { var m = Math.floor(ms / 60000); return Math.floor(m / 60) + ':' + two(m % 60); };
  function mirror() {
    var island = window.orc.island;
    if (!island || !me) return;
    clearTimeout(mirrorTimer); mirrorTimer = setTimeout(mirror, failures ? 15000 : 3000);
    req({ path: '/timers', query: { 'filter[person_id]': me.personId, sort: '-started_at', 'page[size]': 5, include: 'time_entry.task' } }).then(function (body) {
      failures = 0;
      var list = (body.data || []).filter(function (t) { return !t.attributes.stopped_at; }), inc = index(body.included);
      var live = list[0] || null;
      if (linked && linked.timerId && (!live || live.id !== linked.timerId) && Date.now() - (linked.at || 0) > 20000) {
        var cur = running();
        if (cur && cur.id === linked.blockId) {
          var page = S.pages.find(function (p) { return p.blocks.indexOf(cur) !== -1; });
          linked = null; store(LINK_KEY, null);
          A.taskPauses.pause(page, cur); A.flush(); A.setStatus('The Productive timer was stopped elsewhere, so the task is paused.');
        }
      }
      var ours = live && linked && live.id === linked.timerId;
      var content = null;
      if (live && !ours) {
        var entry = inc['time_entries:' + (rel(live, 'time_entry') || {}).id], task = entry && inc['tasks:' + (rel(entry, 'task') || {}).id];
        var started = Date.parse(live.attributes.started_at), base = entry ? (Number(entry.attributes.time) || 0) * 60000 : 0;
        content = { id: 'productive', title: task ? task.attributes.title : 'Productive timer', subtitle: 'Productive timer', image: A.productiveIcon, startedAt: started - base };
        /* The task's estimate in Productive is its time limit: used = time worked on the task so far + this run. */
        var ta = task && task.attributes || {}, tid = task ? task.id : '', own = ownLimit(tid), est = own || (Number(ta.initial_estimate) || 0) * 60000;
        /* Productive's estimate counts all time on the task; a limit set here counts the time the island shows (today on the entry). */
        var workedBase = own ? base : (Number(ta.worked_time) || 0) * 60000;
        if (est > 0) {
          var used = workedBase + Math.max(0, Date.now() - started), left = est - used, raw = window.orc.settings ? window.orc.settings.get('taskWarningMinutes') : null, warn = (raw == null || !isFinite(Number(raw)) ? 5 : Number(raw)) * 60000;
          content.progress = Math.max(0, Math.min(1, used / est));
          content.subtitle = (left >= 0 ? 'Time left ' + P.format(left) : 'Over limit ' + P.format(-left)) + ' · estimate ' + P.format(est);
          content.tint = left <= 0 ? '#E34D43' : warn > 0 && left <= warn ? '#E8952F' : '#FFFFFF';
          if (left <= 0) content.icon = 'exclamationmark.circle.fill'; else if (warn > 0 && left <= warn) content.icon = 'exclamationmark.triangle.fill';
        }
        P.live = { timerId: live.id, title: content.title, startedAt: started, baseMs: base,
          entryId: (rel(live, 'time_entry') || {}).id || '', limitMs: est, workedMs: workedBase, taskId: entry ? (rel(entry, 'task') || {}).id || '' : '' };
        content.actions = [{ id: 'productive-pause', title: 'Pause', icon: 'pause.fill' }, { id: 'productive-open', title: 'Open task', icon: 'arrow.up.right.square' },
          { id: 'productive-stop', title: 'Stop timer', icon: 'stop.fill' }];
      } else {
        P.live = null;
        if (live) setPaused(null);
        else if (P.paused) content = pausedContent(P.paused);
      }
      if (live && !ours) setPaused(null);
      var key = content ? JSON.stringify(content) : '';
      if (key === mirrorKey) return;
      mirrorKey = key; A.emit();
      if (content) { P.mirrored = P.live ? P.live.timerId : null; return island.update(content); }
      P.mirrored = null; return island.end('productive');
    }).catch(function (e) {
      if (/Connect Productive/.test(e.message)) return;
      console.warn(e);
      if (++failures === 3) A.setStatus('Productive island status: ' + e.message, true);
    });
  }
  /* A limit set in Notes for a task running from Productive; without one the Productive estimate is used. */
  var limits = load('notes.productive.limits', {});
  function noteBlock(id) {
    for (var i = 0; i < S.pages.length; i++) for (var j = 0; j < S.pages[i].blocks.length; j++) {
      var b = S.pages[i].blocks[j]; if (b.productive && b.productive.id === String(id)) return { page: S.pages[i], block: b };
    }
    return null;
  }
  /* A limit the user set (in the island or on the Notes to-do) always beats the Productive estimate. */
  function ownLimit(id) {
    if (limits[id]) return limits[id];
    var n = noteBlock(id);
    return n && n.block.timeLimitMs && n.block.timeLimitMs !== n.block.productiveLimit ? n.block.timeLimitMs : 0;
  }
  P.setLimit = function (minutes) {
    var id = P.live && P.live.taskId;
    if (!id) { A.setStatus('This timer has no task to set a limit on.', true); return Promise.resolve(); }
    var n = Number(minutes), note = noteBlock(id);
    if (n > 0) {
      limits[id] = Math.round(n * 60000);
      if (note) { note.block.timeLimitMs = limits[id]; delete note.block.productiveLimit; A.act.touch(note.page); }
    } else {
      delete limits[id];
      if (note && note.block.timeLimitMs && note.block.timeLimitMs !== note.block.productiveLimit) { delete note.block.timeLimitMs; limitFrom(note.block); A.act.touch(note.page); }
    }
    store('notes.productive.limits', limits); A.setStatus(n > 0 ? 'Limit set.' : 'Limit reset to the Productive estimate.'); refresh();
    return Promise.resolve();
  };
  var PAUSE_KEY = 'notes.productive.paused';
  P.paused = load(PAUSE_KEY, null);
  function setPaused(v) { if (P.paused === v) return; P.paused = v; store(PAUSE_KEY, v); }
  function pausedContent(p) {
    return { id: 'productive', title: p.title, subtitle: 'Paused · timer stopped in Productive', image: A.productiveIcon, tint: '#AAAAAA', trailing: P.format(p.totalMs),
      actions: [{ id: 'productive-resume', title: 'Resume timer', icon: 'play.fill' }, { id: 'productive-open', title: 'Open task', icon: 'arrow.up.right.square' },
        { id: 'productive-stop', title: 'Dismiss', icon: 'stop.fill' }] };
  }
  /* What the island page shows: the running Productive timer, or the paused one. */
  P.view = function () {
    if (P.live) return { title: P.live.title, startedAt: P.live.startedAt, baseMs: P.live.baseMs, paused: false, limitMs: P.live.limitMs, workedMs: P.live.workedMs, taskId: P.live.taskId, custom: !!ownLimit(P.live.taskId) };
    if (P.paused) return { title: P.paused.title, paused: true, totalMs: P.paused.totalMs };
    return null;
  };
  function refresh() { mirrorKey = 'x'; mirror(); }
  /* Stop the timer shown in the island (also called from the island page). */
  P.stopLive = function () {
    var id = P.live && P.live.timerId;
    if (!id) { if (P.paused) { setPaused(null); refresh(); } return Promise.resolve(); }
    return serial(function () {
      return stopTimer(id).catch(function () { return stopTimer(id); }).then(function () {
        P.live = null; P.mirrored = null; setPaused(null); A.setStatus('Productive timer stopped.'); refresh();
      });
    });
  };
  /* Pause: the Productive timer stops (time is saved on the entry), the item stays in the island. */
  P.pauseLive = function () {
    var l = P.live;
    if (!l || !l.timerId) return Promise.resolve();
    return serial(function () {
      return stopTimer(l.timerId).catch(function () { return stopTimer(l.timerId); }).then(function () {
        setPaused({ entryId: l.entryId, taskId: l.taskId, title: l.title, totalMs: l.baseMs + Math.max(0, Date.now() - l.startedAt) });
        P.live = null; P.mirrored = null; A.setStatus('Productive timer paused.'); refresh();
      });
    });
  };
  P.resumeLive = function () {
    var p = P.paused;
    if (!p || !p.entryId) return Promise.resolve();
    return serial(function () {
      return req({ method: 'POST', path: '/timers', body: { data: { type: 'timers', relationships: { time_entry: ref('time_entries', p.entryId) } } } })
        .then(function () { setPaused(null); A.setStatus('Productive timer resumed.'); refresh(); });
    });
  };
  /* Open the task in Productive (best effort address: organization id and name). */
  function openById(taskId, url) {
    if (url) return window.orc.openURL({ url: url }).catch(fail);
    return who().then(function (s) {
      var slug = String(s.organizationName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return window.orc.openURL({ url: 'https://app.productive.io/' + s.organizationId + (slug ? '-' + slug : '') + '/tasks/' + taskId });
    }).catch(fail);
  }
  P.openTask = function () {
    var taskId = (P.live && P.live.taskId) || (P.paused && P.paused.taskId);
    if (!taskId) { A.setStatus('This timer has no task to open.', true); return Promise.resolve(); }
    var n = noteBlock(taskId);
    return openById(taskId, n && n.block.productive && n.block.productive.url);
  };
  /* The meta line under a linked to-do opens the task in Productive. */
  function hit(e) {
    var el = e.target && e.target.closest && e.target.closest('.block[data-meta]');
    if (!el || e.button) return null;
    var r = el.getBoundingClientRect();
    if (r.bottom - e.clientY > 18) return null;
    var id = el.getAttribute('data-id'), found = null;
    S.pages.forEach(function (pg) { pg.blocks.forEach(function (b) { if (b.id === id) found = b; }); });
    return found && found.productive ? found.productive : null;
  }
  document.addEventListener('mousedown', function (e) { if (hit(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('click', function (e) { var m = hit(e); if (m) { e.preventDefault(); e.stopPropagation(); openById(m.id, m.url); } }, true);
  if (window.orc.island) window.orc.island.on('action', function (event) {
    if (event.activity !== 'productive') return;
    if (event.id === 'productive-stop') P.stopLive();
    else if (event.id === 'productive-pause') P.pauseLive();
    else if (event.id === 'productive-resume') P.resumeLive();
    else if (event.id === 'productive-open') P.openTask();
  });

  /* Timers and the island start only after the user allowed Notes once (the first Sync asks). */
  var started = false;
  function begin() { if (started) return; started = true; A.subscribe(follow); follow(); mirror(); refreshLinked(); }
  P.begin = begin;
  var wait = setInterval(function () {
    if (!S.loaded) return;
    clearInterval(wait);
    who().then(function (s) { if (s.approved) begin(); }).catch(function () { /* not connected: Sync shows why */ });
  }, 300);
  window.addEventListener('focus', function () { if (started) { mirror(); refreshLinked(); } });
  document.addEventListener('visibilitychange', function () { if (started && !document.hidden) mirror(); });
  window.addEventListener('pagehide', function () { clearTimeout(mirrorTimer); if (window.orc.island) window.orc.island.end('productive').catch(function () {}); });
})();
