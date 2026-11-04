window.App = window.App || {};
(function () {
  const island = window.orc?.island;
  if (!island) return;
  var A = App, last = '', shown = false, active = true;
  var pending = false, dirty = false, failed = false;
  var alternatingTask = '', alternatingSince = 0;
  function current() {
    if (!A.store.loaded) return null;
    for (var i = 0; i < A.store.pages.length; i++) {
      var page = A.store.pages[i];
      var block = page.blocks.find(function (b) { return b.type === 'todo' && !!b.startedAt; });
      if (block) return {page:page,block:block};
    }
    return null;
  }
  function report(error) {
    if (failed) return;
    failed = true; A.setStatus('Dynamic Island: ' + (error.message || String(error)),true);
  }
  function statusFor(item) {
    var now = Date.now();
    var d = A.limits.info(item.block, now), page = item.page.title.trim() || 'Untitled';
    var elapsed = A.timer.format(d.elapsed,true);
    var overtime = Math.max(0,d.elapsed-d.limit);
    var over = '+' + A.timer.format(overtime,true);
    var trailing = elapsed;
    if (d.state === 'over') {
      var taskKey = item.page.id + ':' + item.block.id + ':' + item.block.startedAt + ':' + d.limit;
      if (alternatingTask !== taskKey) {
        alternatingTask = taskKey;
        alternatingSince = now;
      }
      // Show overtime first, then alternate with total elapsed time every four seconds.
      trailing = Math.floor(Math.max(0,now-alternatingSince)/4000) % 2 === 0 ? over : elapsed;
    } else {
      alternatingTask = ''; alternatingSince = 0;
    }
    var subtitle = 'Total time: ' + elapsed;
    if (d.limit) {
      subtitle += d.state === 'over'
        ? ' · Over limit: ' + over
        : d.state === 'near'
          ? ' · Near limit: ' + A.timer.format(d.limit-d.elapsed,true) + ' left'
          : ' · Limit: ' + A.timer.format(d.limit,false);
    }
    subtitle += ' · ' + page;
    var status = {
      title:(item.block.text || '').trim() || 'To-do', subtitle:subtitle,
      icon:d.state === 'over' ? 'exclamationmark.circle.fill' : d.state === 'near' ? 'exclamationmark.triangle.fill' : 'checklist',
      tint:d.state === 'over' ? '#E34D43' : d.state === 'near' ? '#E8952F' : '#FFFFFF',
      trailing:trailing.slice(0,12),
      actions:[{id:'stop',title:'Stop timer',icon:'stop.fill'},{id:'show',title:'Open to-do',icon:'note.text',open:true}]
    };
    if (d.limit) status.progress = Math.max(0,Math.min(1,d.ratio));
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
  island.on('action',function(event) {
    var item = current(); if (!item) { sync(); return; }
    try {
      if (event.id === 'stop') { A.timer.toggle(item.page,item.block); A.flush(); A.setStatus('Timer stopped.'); }
      else if (event.id === 'show') { A.act.select(item.page.id); A.act.focus(item.block.id,'end'); }
      sync();
    } catch (error) { report(error); }
  });
  A.subscribe(sync);
  var timer = setInterval(sync,1000);
  window.addEventListener('pagehide',function() {
    active = false; clearInterval(timer); A.unsubscribe(sync);
    try { Promise.resolve(island.end()).catch(function(error){console.error(error);}); } catch(error){console.error(error);}
    last = ''; shown = false; alternatingTask = ''; alternatingSince = 0;
  });
  window.addEventListener('pageshow',function() {
    if (active) return;
    active = true; A.subscribe(sync); timer = setInterval(sync,1000); sync();
  });
})();
