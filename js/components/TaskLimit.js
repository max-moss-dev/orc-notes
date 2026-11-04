window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, Original = A.TodoTimer;
  A.TaskLimit = function TaskLimit(props) {
    var page = props.page, b = props.b;
    var os = U.useState(false), open = os[0], setOpen = os[1];
    var hs = U.useState(''), hours = hs[0], setHours = hs[1];
    var ms = U.useState(''), minutes = ms[0], setMinutes = ms[1];
    var es = U.useState(''), error = es[0], setError = es[1];
    var ps = U.useState({top:8,left:8}), position = ps[0], setPosition = ps[1];
    var ref = U.useRef(null), input = U.useRef(null), button = U.useRef(null), previous = U.useRef(null);
    var max = A.limits.get(b);
    function close(restore) {
      setOpen(false);
      if (!restore) return;
      var target = button.current || previous.current;
      if (target && target.isConnected) target.focus({preventScroll:true});
    }
    function showAt(left, top) {
      previous.current = document.activeElement;
      setPosition({left:Math.max(8,Math.min(left,innerWidth - 308)),top:Math.max(8,Math.min(top + 6,innerHeight - 340))});
      var limit = A.limits.get(b), totalMinutes = limit / 60000, wholeHours = Math.floor(totalMinutes / 60);
      setHours(limit ? String(wholeHours) : '');
      setMinutes(limit ? String(Math.round((totalMinutes - wholeHours * 60) * 1000000) / 1000000) : '');
      setError(''); setOpen(true);
    }
    U.useLayoutEffect(function () {
      var bar = button.current && button.current.closest('.todo-bar');
      if (bar) bar.classList.toggle('limit-open', open);
      if (A.placeNestedMarks) A.placeNestedMarks();
    }, [open, max]);
    U.useEffect(function () {
      function request(event) {
        var data = event.detail || {};
        if (data.pageId === page.id && data.blockId === b.id) showAt(data.left, data.top);
      }
      window.addEventListener('notes:set-task-limit', request);
      return function () { window.removeEventListener('notes:set-task-limit', request); };
    }, [page.id,b.id]);
    U.useEffect(function () {
      if (!open) return;
      if (input.current) { input.current.focus(); input.current.select(); }
      function outside(e) {
        if (ref.current && !ref.current.contains(e.target) && !(button.current && button.current.contains(e.target))) close(false);
      }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(true); return; }
        if (e.key !== 'Tab' || !ref.current) return;
        var nodes = ref.current.querySelectorAll('button,input'), first = nodes[0], last = nodes[nodes.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      function dismiss() { close(false); }
      function scroll(e) { if (!ref.current || !ref.current.contains(e.target)) dismiss(); }
      document.addEventListener('mousedown', outside);
      document.addEventListener('keydown', key, true);
      document.addEventListener('scroll', scroll, true);
      window.addEventListener('resize', dismiss);
      return function () {
        document.removeEventListener('mousedown', outside);
        document.removeEventListener('keydown', key, true);
        document.removeEventListener('scroll', scroll, true);
        window.removeEventListener('resize', dismiss);
      };
    }, [open]);
    function show(e) {
      if (open) { close(false); return; }
      var r = e.currentTarget.getBoundingClientRect();
      showAt(r.right - 300,r.bottom);
    }
    function save(e) {
      e.preventDefault();
      try {
        var hh = hours.trim() ? Number(hours) : 0, mm = minutes.trim() ? Number(minutes) : 0;
        if (!isFinite(hh) || hh < 0 || Math.floor(hh) !== hh) throw new Error('Hours must be a whole number of 0 or more.');
        if (!isFinite(mm) || mm < 0 || mm >= 60) throw new Error('Minutes must be 0 or more and less than 60.');
        if (hh * 60 + mm <= 0) throw new Error('Enter a limit greater than zero.');
        A.limits.set(page,b,hh * 60 + mm);
        close(true); A.setStatus('Task time limit saved.');
      } catch (err) { setError(err.message); }
    }
    return h`<${U.Fragment}>
      <button ref=${button} type='button' class='task-limit-button' aria-label=${max ? 'Edit task time limit: ' + A.timer.format(max,false) : 'Set task time limit'} aria-haspopup='dialog' aria-expanded=${String(open)} title=${'Time limit · ' + A.limits.warningText()} onMouseDown=${function(e){e.preventDefault();}} onClick=${show}>${max ? A.timer.format(max,false) + ' limit' : 'Set time limit'}</button>
      ${open ? h`<section ref=${ref} class='timer-pop limit-dialog' role='dialog' aria-modal='true' aria-label='Task time limit' style=${{top:position.top+'px',left:position.left+'px'}}>
        <div class='timer-pop-head'><h2>Task time limit</h2><button type='button' class='timer-pop-close' aria-label='Close time limit' onClick=${function(){close(true);}}>×</button></div>
        <p>Applies to all tracked sessions for this task. ${A.limits.warningText()} Change the warning in Settings → App settings → Notes.</p>
        <form class='timer-edit' onSubmit=${save}>
          <div class='limit-duration-fields'>
            <label>Hours<input ref=${input} type='number' min='0' max='8760' step='1' inputmode='numeric' value=${hours} onInput=${function(e){setHours(e.target.value);setError('');}} /></label>
            <label>Minutes<input type='number' min='0' max='59.999999' step='any' inputmode='decimal' value=${minutes} onInput=${function(e){setMinutes(e.target.value);setError('');}} /></label>
          </div>
          ${error ? h`<div class='timer-error' role='alert'>${error}</div>` : null}
          <div class='timer-edit-actions'><button type='submit' class='btn'>Save limit</button>${max ? h`<button type='button' class='btn' onClick=${function(){A.limits.clear(page,b);close(true);A.setStatus('Task time limit removed.');}}>Remove limit</button>` : null}<button type='button' class='btn' onClick=${function(){close(true);}}>Cancel</button></div>
        </form>
      </section>` : null}
    <//>`;
  };
  A.TodoTimer = function TodoTimerWithLimit(props) {
    var node = Original(props);
    node.props.children = [node.props.children, h`<${A.TaskLimit} key='task-limit' page=${props.page} b=${props.b} />`];
    return node;
  };
})();
