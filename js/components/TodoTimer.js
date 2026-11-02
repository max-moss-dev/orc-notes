window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, useEffect = U.useEffect, useRef = U.useRef, useState = U.useState;
  function noFocus(e) { e.preventDefault(); }
  function playSvg() { return h`<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4.5 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25A.75.75 0 0 1 4.5 13.25V2.75z'/></svg>`; }
  function stopSvg() { return h`<svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg>`; }
  function dateTime(t) { return new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }
  A.TodoTimer = function TodoTimer(props) {
    var page = props.page, b = props.b, running = !!b.startedAt, spent = Number(b.spent) || 0;
    var timeRef = useRef(null), popRef = useRef(null), pillRef = useRef(null);
    var ps = useState(false), open = ps[0], setOpen = ps[1];
    var loc = useState({ top: 8, left: 8 }), position = loc[0], setPosition = loc[1];
    useEffect(function () {
      if (!running) return;
      function tick() { var el = timeRef.current; if (!el || !b.startedAt) return; var txt = A.timer.format(A.timer.totalMs(b, Date.now()), true); if (el.textContent !== txt) el.textContent = txt; }
      tick(); var id = setInterval(tick, 500); return function () { clearInterval(id); };
    }, [running, b.startedAt, spent]);
    useEffect(function () {
      if (!open) return;
      function outside(e) { if (popRef.current && !popRef.current.contains(e.target) && pillRef.current && !pillRef.current.contains(e.target)) setOpen(false); }
      function key(e) { if (e.key === 'Escape') { setOpen(false); if (pillRef.current) pillRef.current.focus(); } }
      document.addEventListener('mousedown', outside); document.addEventListener('keydown', key);
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key); };
    }, [open]);
    function togglePop(e) {
      if (open) { setOpen(false); return; }
      var r = e.currentTarget.getBoundingClientRect();
      setPosition({ left: Math.max(8, Math.min(r.right - 300, window.innerWidth - 308)), top: Math.max(8, Math.min(r.bottom + 6, window.innerHeight - 180)) });
      setOpen(true);
    }
    var sessions = Array.isArray(b.sessions) ? b.sessions : [];
    var showTime = running || spent > 0;
    var label = running ? A.timer.format(A.timer.totalMs(b, Date.now()), true) : (spent > 0 ? A.timer.format(spent, false) : '');
    var title = running ? 'Stop timer' : 'Start timer';
    var isHover = A.timer.getHoverId && A.timer.getHoverId() === b.id;
    var count = sessions.length + (running ? 1 : 0);
    return h`<div class=${'todo-bar' + (isHover ? ' hover' : '')} data-k='tbar' data-for=${b.id}>
      ${showTime ? h`<button ref=${pillRef} type='button' class=${'todo-time' + (running ? ' on' : '')} aria-label='Show work intervals' aria-expanded=${open ? 'true' : 'false'} onMouseDown=${noFocus} onClick=${togglePop}><span ref=${timeRef}>${label}</span></button>` : null}
      <button type='button' class=${'todo-btn' + (running ? ' stop' : '')} tabindex='-1' title=${title} aria-label=${title + ': ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${noFocus} onClick=${function () { A.timer.toggle(page, b); }}>${running ? stopSvg() : playSvg()}</button>
      ${open ? h`<div ref=${popRef} class='timer-pop' role='dialog' aria-label='Work intervals' style=${{ top: position.top + 'px', left: position.left + 'px' }}>
        <div class='timer-pop-head'><span>Work intervals</span><button type='button' class='timer-pop-close' aria-label='Close' onClick=${function () { setOpen(false); }}>×</button></div>
        <div class='timer-pop-summary'>${count + ' ' + (count === 1 ? 'session' : 'sessions')}${spent > 0 && !sessions.length ? ' · Earlier time has no interval details' : ''}</div>
        ${running ? h`<div class='timer-session'><strong>In progress</strong><span>${'Started ' + dateTime(b.startedAt)}</span></div>` : null}
        ${sessions.slice().reverse().map(function (s, i) { return h`<div class='timer-session' key=${s.start + ':' + s.end + ':' + i}><strong>${A.timer.format(Math.max(1000, s.end - s.start), false)}</strong><span>${dateTime(s.start) + ' – ' + dateTime(s.end)}</span></div>`; })}
      </div>` : null}
    </div>`;
  };
})();