window.App = window.App || {};
(function () {
  const island = window.orc?.island;
  if (!island) return;
  var A = App, settings = window.orc.settings;
  var last = '', shown = false, active = true;
  var pending = false, dirty = false, failed = false;
  var alternatingTask = '', alternatingSince = 0;
  function preference(id, fallback) {
    var value = settings ? settings.get(id) : null;
    return value == null ? fallback : value;
  }
  function duration(id, fallback, min, max) {
    var n = Number(preference(id, fallback));
    return (isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback) * 1000;
  }
  function current() {
    if (!A.store.loaded) return null;
    for (var i = 0; i < A.store.pages.length; i++) {
      var page = A.store.pages[i];
      var block = page.blocks.find(function (b) { return b.type === 'todo' && !!b.startedAt; });
      if (block) return {page:page, block:block};
    }
    return null;
  }
  function report(error) {
    if (failed) return;
    failed = true;
    A.setStatus('Dynamic Island: ' + (error.message || String(error)), true);
  }
  function statusFor(item) {
    var now = Date.now(), d = A.limits.info(item.block, now);
    var page = item.page.title.trim() || 'Untitled';
    var elapsed = A.timer.format(d.elapsed, true);
    var over = '+' + A.timer.format(Math.max(0, d.elapsed - d.limit), true);
    var remaining = A.timer.format(Math.max(0, d.limit - d.elapsed), true);
    var trailing = d.limit && d.state !== 'over' ? remaining + ' left' : elapsed;
    if (d.state === 'over') {
      var mode = preference('islandOverLimitDisplay', 'alternate');
      var totalDuration = duration('islandTotalSeconds', 25, 2, 120);
      var overtimeDuration = duration('islandOvertimeSeconds', 5, 1, 60);
      var taskKey = [item.page.id, item.block.id, item.block.startedAt, d.limit, mode, totalDuration, overtimeDuration].join(':');
      if (alternatingTask !== taskKey) { alternatingTask = taskKey; alternatingSince = now; }
      if (mode === 'overtime') trailing = over;
      else if (mode !== 'total') {
        var phase = Math.max(0, now - alternatingSince) % (totalDuration + overtimeDuration);
        trailing = phase < totalDuration ? elapsed : over;
      }
    } else { alternatingTask = ''; alternatingSince = 0; }
    var subtitle = d.limit ? (d.state === 'over' ? 'Over limit: ' + over : 'Time left: ' + remaining) + ' · Total time: ' + elapsed : 'Total time: ' + elapsed;
    subtitle += ' · ' + page;
    var status = {
      title:(item.block.text || '').trim() || 'To-do',
      subtitle:subtitle,
      icon:d.state === 'over' ? 'exclamationmark.circle.fill' : d.state === 'near' ? 'exclamationmark.triangle.fill' : 'checklist',
      tint:d.state === 'over' ? '#E34D43' : d.state === 'near' ? '#E8952F' : '#FFFFFF',
      trailing:trailing.length <= 12 ? trailing : (d.limit && d.state !== 'over' ? remaining : trailing).slice(0, 12),
      actions:[{id:'stop',title:'Stop timer',icon:'stop.fill'},{id:'show',title:'Open to-do',icon:'note.text',open:true},{id:'limit',title:d.limit ? 'Change limit' : 'Set limit',icon:'timer',open:true}]
    };
    if (d.limit && preference('islandShowProgress', true) !== false) status.progress = Math.max(0, Math.min(1, d.ratio));
    return status;
  }
  async function sync() {
    if (!active) return;
    if (pending) { dirty = true; return; }
    var item = current(), status = item ? statusFor(item) : null;
    if (!item) { alternatingTask = ''; alternatingSince = 0; }
    var key = status ? JSON.stringify(status) : '';
    if (key === last && (status || !shown)) return;
    pending = true;
    try {
      if (status) { shown = true; await island.update(status); }
      else if (shown) { await island.end(); shown = false; }
      last = key; failed = false;
    } catch (error) { report(error); }
    finally {
      pending = false;
      if (!active) { try { await island.end(); } catch (error) { console.error(error); } }
      else if (dirty) { dirty = false; sync(); }
    }
  }
  function openLimit(item) {
    A.act.select(item.page.id);
    A.act.focus(item.block.id, 'end');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var row = A.dom.byId(item.block.id);
        var rect = row && row.getBoundingClientRect();
        window.dispatchEvent(new CustomEvent('notes:set-task-limit', {detail:{pageId:item.page.id,blockId:item.block.id,left:rect ? rect.left : 8,top:rect ? rect.bottom : 8}}));
      });
    });
  }
  island.on('action', function (event) {
    var item = current();
    if (!item) { sync(); return; }
    try {
      if (event.id === 'stop') { A.timer.toggle(item.page, item.block); A.flush(); A.setStatus('Timer stopped.'); }
      else if (event.id === 'show') { A.act.select(item.page.id); A.act.focus(item.block.id, 'end'); }
      else if (event.id === 'limit') openLimit(item);
      sync();
    } catch (error) { report(error); }
  });
  if (settings && settings.on) settings.on(function (id) {
    if (['islandOverLimitDisplay','islandTotalSeconds','islandOvertimeSeconds','islandShowProgress','taskWarningMinutes'].indexOf(id) !== -1) sync();
  });
  A.subscribe(sync);
  var timer = setInterval(sync, 1000);
  window.addEventListener('pagehide', function () {
    active = false; clearInterval(timer); A.unsubscribe(sync);
    try { Promise.resolve(island.end()).catch(function (error) { console.error(error); }); } catch (error) { console.error(error); }
    last = ''; shown = false; alternatingTask = ''; alternatingSince = 0;
  });
  window.addEventListener('pageshow', function () {
    if (active) return;
    active = true; A.subscribe(sync); timer = setInterval(sync, 1000); sync();
  });
})();