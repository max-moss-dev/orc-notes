window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI;
  A.PauseHistory = function PauseHistory(props) {
    var block = props.b, ref = U.useRef(null), list = A.taskPauses.entries(block);
    U.useEffect(function () {
      if (!block.pausedAt) return;
      function tick() {
        var root = ref.current;
        if (!root) return;
        var total = root.querySelector('.pause-total');
        var current = root.querySelector('[data-pause-start]');
        var value = A.timer.format(A.taskPauses.total(block), true);
        if (total && total.textContent !== value) total.textContent = value;
        if (current) {
          value = A.timer.format(Math.max(0, Date.now() - Number(current.dataset.pauseStart)), true);
          if (current.textContent !== value) current.textContent = value;
        }
      }
      tick(); var timer = setInterval(tick, 500);
      return function () { clearInterval(timer); };
    }, [block.pausedAt, list.length]);
    return U.html`<details ref=${ref} class='pause-history' open=${!!block.pausedAt}>
      <summary><span>Pauses · ${list.length}</span><strong class='pause-total'>${A.timer.format(A.taskPauses.total(block), true)}</strong></summary>
      <p class='pause-note'>Pause time is excluded from tracked work and daily work totals.</p>
      ${list.length ? list.map(function (pause, index) {
        return U.html`<div key=${String(pause.start) + ':' + index} class='pause-entry'><div class='pause-entry-heading'><strong>${pause.end ? 'Pause' : 'Paused · In progress'}</strong><span class='pause-duration' data-pause-start=${pause.end ? null : String(pause.start)}>${A.timer.format(A.taskPauses.duration(pause), true)}</span></div><span class='pause-range'>${pause.end ? A.intervalDates.range(pause) : 'Started: ' + new Date(pause.start).toLocaleDateString([], {year:'numeric',month:'short',day:'numeric'}) + ' ' + A.intervalDates.timeValue(pause.start)}</span></div>`;
      }).reverse() : U.html`<p class='pause-note'>No pauses recorded. Pause a running task to log one here.</p>`}
    </details>`;
  };
})();
