window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;

  function totals() {
    var now = Date.now(), total = 0, running = false;
    A.store.pages.forEach(function (page) {
      page.blocks.forEach(function (block) {
        total += A.timer.totalMs(block, now);
        if (block.startedAt) running = true;
      });
    });
    return { total: total, running: running };
  }

  A.TrackedTotal = function TrackedTotal() {
    var valueRef = U.useRef(null), current = totals();
    U.useEffect(function () {
      if (!current.running) return;
      function tick() {
        var element = valueRef.current;
        if (!element) return;
        var text = A.timer.format(totals().total, true);
        if (element.textContent !== text) element.textContent = text;
      }
      tick();
      var timer = setInterval(tick, 500);
      return function () { clearInterval(timer); };
    }, [current.running]);
    if (!current.running && current.total <= 0) return null;
    return h`<span class='tracked-total' title='Total tracked time across all notes' role='group' aria-label='Total tracked time across all notes'>
      <span>Total tracked</span>
      <span ref=${valueRef} class='tracked-total-value'>${A.timer.format(current.total, true)}</span>
    </span>`;
  };
})();
