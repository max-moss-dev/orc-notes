window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, useEffect = U.useEffect, useRef = U.useRef, useState = U.useState;
  function noFocus(e) { e.preventDefault(); }
  function playSvg() { return h`<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4.5 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25a.75.75 0 0 1-1.14-.64V2.75z'/></svg>`; }
  function stopSvg() { return h`<svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg>`; }
  function timeValue(t) { var d = new Date(t), pad = function (n) { return String(n).padStart(2, '0'); }; return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function withTime(original, value) {
    var m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec((value || '').trim());
    if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return NaN;
    var d = new Date(original);
    if (!isFinite(d.getTime())) return NaN;
    d.setHours(+m[1], +m[2], +(m[3] || 0), 0);
    return d.getTime();
  }
  A.TodoTimer = function TodoTimer(props) {
    var page = props.page, b = props.b, running = !!b.startedAt, spent = Number(b.spent) || 0;
    var timeRef = useRef(null), popRef = useRef(null), pillRef = useRef(null);
    var ps = useState(false), open = ps[0], setOpen = ps[1];
    var loc = useState({ top: 8, left: 8 }), position = loc[0], setPosition = loc[1];
    var es = useState(null), editing = es[0], setEditing = es[1];
    var ss = useState(''), start = ss[0], setStart = ss[1];
    var ee = useState(''), end = ee[0], setEnd = ee[1];
    var er = useState(''), error = er[0], setError = er[1];
    var cs = useState(false), clearArmed = cs[0], setClearArmed = cs[1];
    var ds = useState(null), deleteArmed = ds[0], setDeleteArmed = ds[1];
    useEffect(function () {
      if (!running) return;
      function tick() { var el = timeRef.current; if (!el || !b.startedAt) return; var txt = A.timer.format(A.timer.totalMs(b, Date.now()), true); if (el.textContent !== txt) el.textContent = txt; }
      tick(); var id = setInterval(tick, 500); return function () { clearInterval(id); };
    }, [running, b.startedAt, spent]);
    useEffect(function () {
      if (!open) return;
      function outside(e) { if (popRef.current && !popRef.current.contains(e.target) && pillRef.current && !pillRef.current.contains(e.target)) { setOpen(false); setClearArmed(false); setDeleteArmed(null); } }
      function key(e) { if (e.key === 'Escape') { setOpen(false); setClearArmed(false); setDeleteArmed(null); if (pillRef.current) pillRef.current.focus(); } }
      document.addEventListener('mousedown', outside); document.addEventListener('keydown', key);
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key); };
    }, [open]);
    function togglePop(e) {
      if (open) { setOpen(false); setClearArmed(false); setDeleteArmed(null); return; }
      var r = e.currentTarget.getBoundingClientRect();
      setPosition({ left: Math.max(8, Math.min(r.right - 340, window.innerWidth - 348)), top: Math.max(8, Math.min(r.bottom + 6, window.innerHeight - 180)) });
      setEditing(null); setError(''); setClearArmed(false); setDeleteArmed(null); setOpen(true);
    }
    function edit(i, s) { setEditing(i); setStart(timeValue(s.start)); setEnd(timeValue(s.end)); setError(''); setClearArmed(false); setDeleteArmed(null); }
    function saveEdit(e) {
      if (e) e.preventDefault();
      var s = b.sessions && b.sessions[editing];
      if (!s) { setError('This interval is no longer available.'); return; }
      var a = withTime(s.start, start), z = withTime(s.end, end);
      if (!isFinite(a) || !isFinite(z)) { setError('Enter valid 24-hour times, such as 09:30:00.'); return; }
      if (z <= a) { setError('End must be after start on the original dates.'); return; }
      var oldDuration = Math.max(1000, s.end - s.start), newDuration = Math.max(1000, z - a);
      b.spent = Math.max(0, (Number(b.spent) || 0) - oldDuration + newDuration);
      b.sessions[editing] = { start: a, end: z };
      setEditing(null); setError(''); A.act.touch(page);
      A.setStatus('Interval saved.');
    }
    function removeInterval(i) {
      if (deleteArmed !== i) { setDeleteArmed(i); setEditing(null); setClearArmed(false); setError(''); return; }
      var s = b.sessions && b.sessions[i];
      if (!s) { setDeleteArmed(null); return; }
      b.spent = Math.max(0, (Number(b.spent) || 0) - Math.max(1000, s.end - s.start));
      b.sessions.splice(i, 1);
      setDeleteArmed(null); setEditing(null); A.act.touch(page);
      A.setStatus('Interval removed. Cmd+Z brings it back.');
    }
    function clear() {
      if (!clearArmed) { setClearArmed(true); setEditing(null); setDeleteArmed(null); setError(''); return; }
      b.startedAt = 0; b.spent = 0; b.sessions = [];
      setClearArmed(false); setOpen(false); A.act.touch(page);
    }
    var sessions = Array.isArray(b.sessions) ? b.sessions : [];
    var showTime = running || spent > 0;
    var label = running ? A.timer.format(A.timer.totalMs(b, Date.now()), true) : (spent > 0 ? A.timer.format(spent, false) : '');
    var title = running ? 'Stop timer' : 'Start timer';
    var isHover = A.timer.getHoverId && A.timer.getHoverId() === b.id;
    var count = sessions.length + (running ? 1 : 0);
    return h`<div class=${'todo-bar' + (isHover ? ' hover' : '')} data-k='tbar' data-for=${b.id}>
      ${showTime ? h`<button ref=${pillRef} type='button' class=${'todo-time' + (running ? ' on' : '')} aria-label='Show timer options and work intervals' aria-expanded=${open ? 'true' : 'false'} onMouseDown=${noFocus} onClick=${togglePop}><span ref=${timeRef}>${label}</span></button>` : null}
      <button type='button' class=${'todo-btn' + (running ? ' stop' : '')} tabindex='-1' title=${title} aria-label=${title + ': ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${noFocus} onClick=${function () { A.timer.toggle(page, b); }}>${running ? stopSvg() : playSvg()}</button>
      ${open ? h`<div ref=${popRef} class='timer-pop' role='dialog' aria-label='Timer and work intervals' style=${{ top: position.top + 'px', left: position.left + 'px' }}>
        <div class='timer-pop-head'><span>Work intervals</span><button type='button' class='timer-pop-close' aria-label='Close' onClick=${function () { setOpen(false); }}>×</button></div>
        <div class='timer-pop-summary'>${count + ' ' + (count === 1 ? 'session' : 'sessions')}${spent > 0 && !sessions.length ? ' · Earlier time has no interval details' : ''}</div>
        ${running ? h`<div class='timer-session'><strong>In progress</strong><span>Started: ${timeValue(b.startedAt)}</span></div>` : null}
        ${sessions.map(function (s, i) { return { session: s, index: i }; }).reverse().map(function (item) { var s = item.session, i = item.index; return h`<div class='timer-session' key=${i}>
          <div class='timer-session-head'><strong>${A.timer.format(Math.max(1000, s.end - s.start), false)}</strong><div class='timer-edit-actions' style=${{ marginTop: 0 }}><button type='button' class='btn' onClick=${function () { edit(i, s); }}>Edit</button><button type='button' class=${'btn danger' + (deleteArmed === i ? ' armed' : '')} aria-label=${deleteArmed === i ? 'Confirm remove interval' : 'Remove interval'} onClick=${function () { removeInterval(i); }}>${deleteArmed === i ? 'Confirm remove' : 'Remove'}</button>${deleteArmed === i ? h`<button type='button' class='btn' onClick=${function () { setDeleteArmed(null); }}>Cancel</button>` : null}</div></div>
          ${editing === i ? h`<form class='timer-edit' onSubmit=${saveEdit}><label>Start time<input type='text' inputmode='numeric' autocomplete='off' placeholder='HH:MM:SS' value=${start} onInput=${function (e) { setStart(e.target.value); }} /></label><label>End time<input type='text' inputmode='numeric' autocomplete='off' placeholder='HH:MM:SS' value=${end} onInput=${function (e) { setEnd(e.target.value); }} /></label><div>24-hour time; seconds optional.</div>${error ? h`<div class='timer-error' role='alert'>${error}</div>` : null}<div class='timer-edit-actions'><button type='submit' class='btn'>Save interval</button><button type='button' class='btn' onClick=${function () { setEditing(null); setError(''); }}>Cancel</button></div></form>` : h`<span>Start: ${timeValue(s.start)} · End: ${timeValue(s.end)}</span>`}
        </div>`; })}
        <div class='timer-pop-actions'><button type='button' class=${'btn danger' + (clearArmed ? ' armed' : '')} onClick=${clear}>${clearArmed ? 'Confirm clear timer' : 'Clear timer'}</button>${clearArmed ? h`<button type='button' class='btn' onClick=${function () { setClearArmed(false); }}>Cancel</button>` : null}</div>
      </div>` : null}
    </div>`;
  };
})();