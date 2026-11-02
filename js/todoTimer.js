window.App = window.App || {};
(function () {
  var A = App, S = A.store;

  function totalMs(b, now) {
    var base = Number(b.spent) || 0;
    var run = b.startedAt ? Math.max(0, (now || Date.now()) - b.startedAt) : 0;
    return base + run;
  }

  /* Formats milliseconds into a compact human duration (e.g., 45s, 3m 12s, 1h 05m). */
  function format(ms, live) {
    var sec = Math.max(0, Math.floor((ms || 0) / 1000));
    if (!live && sec === 0 && ms > 0) sec = 1;
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    if (live) {
      return h > 0 ? (h + ':' + pad(m) + ':' + pad(s)) : (m + ':' + pad(s));
    }
    if (h > 0) return m > 0 ? (h + 'h ' + m + 'm') : (h + 'h');
    if (m > 0) return s > 0 ? (m + 'm ' + s + 's') : (m + 'm');
    return sec + 's';
  }

  /* Stops any running to-do across all pages, accumulating its elapsed time into b.spent. */
  function stopAll(now, exceptId) {
    var t = now || Date.now(), changed = false;
    S.pages.forEach(function (p) {
      var pageChanged = false;
      p.blocks.forEach(function (b) {
        if (b.startedAt && b.id !== exceptId) {
          var add = Math.max(1000, t - b.startedAt);
          b.spent = (Number(b.spent) || 0) + add;
          b.startedAt = 0;
          pageChanged = true;
          changed = true;
        }
      });
      if (pageChanged) p.updated = t;
    });
    return changed;
  }

  function toggle(page, b) {
    var now = Date.now();
    if (b.startedAt) {
      var add = Math.max(1000, now - b.startedAt);
      b.spent = (Number(b.spent) || 0) + add;
      b.startedAt = 0;
      A.act.touch(page);
      return;
    }
    stopAll(now, b.id);
    if (b.checked) b.checked = false;
    b.startedAt = now;
    A.act.touch(page);
  }

  function stopBlock(b) {
    if (!b || !b.startedAt) return;
    var now = Date.now();
    b.spent = (Number(b.spent) || 0) + Math.max(1000, now - b.startedAt);
    b.startedAt = 0;
  }

  A.timer = {
    totalMs: totalMs,
    format: format,
    toggle: toggle,
    stopBlock: stopBlock,
    stopAll: stopAll
  };
})();
