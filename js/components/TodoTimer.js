window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useEffect = U.useEffect, useRef = U.useRef;
  function noFocus(e) { e.preventDefault(); }

  function playSvg() {
    return h`<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4.5 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25A.75.75 0 0 1 4.5 13.25V2.75z'/></svg>`;
  }
  function stopSvg() {
    return h`<svg viewBox='0 0 16 16' aria-hidden='true'><rect x='3.5' y='3.5' width='9' height='9' rx='1.5'/></svg>`;
  }

  /* Play/Stop button and elapsed time badge on the right side of a to-do block.
     While running, updates the badge text in place so the DOM never rebuilds under the pointer. */
  A.TodoTimer = function TodoTimer(props) {
    var page = props.page, b = props.b;
    var running = !!b.startedAt;
    var spent = Number(b.spent) || 0;
    var timeRef = useRef(null);

    useEffect(function () {
      if (!running) return;
      function tick() {
        var el = timeRef.current;
        if (!el || !b.startedAt) return;
        var txt = A.timer.format(A.timer.totalMs(b, Date.now()), true);
        if (el.textContent !== txt) el.textContent = txt;
      }
      tick();
      var id = setInterval(tick, 500);
      return function () { clearInterval(id); };
    }, [running, b.startedAt, spent]);

    var showTime = running || spent > 0;
    var label = running ? A.timer.format(A.timer.totalMs(b, Date.now()), true) : (spent > 0 ? A.timer.format(spent, false) : '');
    var title = running ? 'Stop timer' : 'Start timer';

    return h`<div class='todo-bar' data-k='tbar' data-for=${b.id}>
      ${showTime ? h`<span ref=${timeRef} class=${'todo-time' + (running ? ' on' : '')} title=${running ? 'Timer running' : 'Time spent'}>${label}</span>` : null}
      <button type='button' class=${'todo-btn' + (running ? ' stop' : '')} tabindex='-1'
        title=${title} aria-label=${title + ': ' + ((b.text || '').trim() || 'To-do')}
        onMouseDown=${noFocus} onClick=${function () { A.timer.toggle(page, b); }}>
        ${running ? stopSvg() : playSvg()}
      </button>
    </div>`;
  };
})();
