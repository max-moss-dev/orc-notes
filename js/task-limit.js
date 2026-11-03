window.App = window.App || {};
(function () {
  var A = App;
  function limit(b) { var n = Number(b.timeLimitMs); return isFinite(n) && n > 0 ? n : 0; }
  function info(b, now) {
    var max = limit(b), elapsed = A.timer.totalMs(b, now || Date.now());
    var ratio = max ? elapsed / max : 0;
    return { limit: max, elapsed: elapsed, ratio: ratio, state: max ? (ratio >= 1 ? 'over' : ratio >= 0.8 ? 'near' : '') : '' };
  }
  function set(page, b, minutes) {
    var n = Number(minutes);
    if (!isFinite(n) || n <= 0 || n > 525600) throw new Error('Enter a limit greater than 0 and no more than 525600 minutes.');
    b.timeLimitMs = Math.max(1000, Math.round(n * 60000));
    A.act.touch(page);
  }
  function clear(page, b) { delete b.timeLimitMs; A.act.touch(page); }
  function paint() {
    if (!A.store.loaded) return;
    var page = A.act.active(); if (!page) return;
    page.blocks.forEach(function (b) {
      if (b.type !== 'todo') return;
      var row = A.dom.byId(b.id); if (!row) return;
      var data = info(b);
      row.classList.toggle('has-task-limit', !!data.limit);
      if (data.state) {
        if (row.getAttribute('data-limit-state') !== data.state) row.setAttribute('data-limit-state', data.state);
      } else if (row.hasAttribute('data-limit-state')) row.removeAttribute('data-limit-state');
      var bar = document.querySelector('.todo-bar[data-for=' + JSON.stringify(b.id) + ']');
      if (bar) { bar.classList.toggle('limit-near', data.state === 'near'); bar.classList.toggle('limit-over', data.state === 'over'); }
    });
  }
  A.limits = { get: limit, info: info, set: set, clear: clear, paint: paint };
  var frame = null;
  A.subscribe(function () { if (frame === null) frame = requestAnimationFrame(function () { frame = null; paint(); }); });
  var timer = setInterval(paint, 1000);
  window.addEventListener('pagehide', function () { clearInterval(timer); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { clearInterval(timer); timer = setInterval(paint, 1000); paint(); } });
})();
