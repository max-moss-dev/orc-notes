window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI;
  A.CurrentInterval = function CurrentInterval(props) {
    var b = props.b, ref = U.useRef(null);
    function duration() { return A.timer.format(Math.max(0, Date.now() - Number(b.startedAt)), true); }
    U.useEffect(function () {
      function tick() {
        var el = ref.current;
        if (!el || !b.startedAt) return;
        var text = duration();
        if (el.textContent !== text) el.textContent = text;
      }
      tick();
      var timer = setInterval(tick, 500);
      return function () { clearInterval(timer); };
    }, [b.startedAt]);
    return U.html`<div class='timer-session timer-current-session'><div class='timer-current-heading'><strong>In progress</strong><span ref=${ref} class='timer-current-duration' role='timer' aria-label='Current interval duration'>${duration()}</span></div><span>Started: ${A.intervalDates.timeValue(b.startedAt)}</span></div>`;
  };
})();
