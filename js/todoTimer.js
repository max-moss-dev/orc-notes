window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  function totalMs(b, now) { return (Number(b.spent) || 0) + (b.startedAt ? Math.max(0, (now || Date.now()) - b.startedAt) : 0); }
  function format(ms, live) {
    var sec = Math.max(0, Math.floor((ms || 0) / 1000));
    if (!live && sec === 0 && ms > 0) sec = 1;
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    if (live) return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
    if (h > 0) return m > 0 ? h + 'h ' + m + 'm' : h + 'h';
    if (m > 0) return s > 0 ? m + 'm ' + s + 's' : m + 'm';
    return sec + 's';
  }
  function finish(b, now) {
    if (!b || !b.startedAt) return false;
    var start = Number(b.startedAt), end = Math.max(start, now || Date.now());
    if (!Array.isArray(b.sessions)) b.sessions = [];
    b.sessions.push({ start: start, end: end });
    b.spent = (Number(b.spent) || 0) + Math.max(1000, end - start);
    b.startedAt = 0;
    return true;
  }
  function stopAll(now, exceptId) {
    var t = now || Date.now(), changed = false;
    S.pages.forEach(function (p) {
      var pageChanged = false;
      p.blocks.forEach(function (b) { if (b.id !== exceptId && finish(b, t)) pageChanged = true; });
      if (pageChanged) { p.updated = t; if (A.history) A.history.record(p); changed = true; }
    });
    return changed;
  }
  function toggle(page, b) {
    var now = Date.now();
    if (b.startedAt) { finish(b, now); A.act.touch(page); return; }
    stopAll(now, b.id);
    if (b.checked) b.checked = false;
    b.startedAt = now;
    A.act.touch(page);
  }
  function stopBlock(b) { finish(b, Date.now()); }
  var curHoverId = null;
  function setHover(id) {
    if (id === curHoverId) return;
    if (curHoverId) { var prev = document.querySelector('.todo-bar[data-for=' + JSON.stringify(curHoverId) + ']'); if (prev) prev.classList.remove('hover'); }
    curHoverId = id;
    if (curHoverId) { var next = document.querySelector('.todo-bar[data-for=' + JSON.stringify(curHoverId) + ']'); if (next) next.classList.add('hover'); }
  }
  function hoverRowOf(target) {
    if (!target || target.nodeType !== 1) return null;
    var blk = target.closest ? target.closest('.block.todo') : null;
    if (blk) return blk.getAttribute('data-id');
    var mark = target.closest ? target.closest('[data-for]') : null;
    if (mark) { var id = mark.getAttribute('data-for'); if (document.querySelector('.block.todo[data-id=' + JSON.stringify(id) + ']')) return id; }
    return null;
  }
  document.addEventListener('mousemove', function (e) { setHover(A.drag && A.drag.active ? null : hoverRowOf(e.target)); });
  document.addEventListener('mouseleave', function () { setHover(null); });
  A.timer = { totalMs: totalMs, format: format, toggle: toggle, stopBlock: stopBlock, stopAll: stopAll, getHoverId: function () { return curHoverId; }, setHover: setHover };
})();