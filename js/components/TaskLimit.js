window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, Original = A.TodoTimer;
  A.TaskLimit = function TaskLimit(props) {
    var page = props.page, b = props.b;
    var os = U.useState(false), open = os[0], setOpen = os[1];
    var vs = U.useState(''), value = vs[0], setValue = vs[1];
    var es = U.useState(''), error = es[0], setError = es[1];
    var ps = U.useState({top:8,left:8}), position = ps[0], setPosition = ps[1];
    var ref = U.useRef(null), input = U.useRef(null), button = U.useRef(null);
    var max = A.limits.get(b);
    function close(restore) { setOpen(false); if (restore && button.current) button.current.focus({preventScroll:true}); }
    U.useEffect(function () {
      if (!open) return;
      if (input.current) { input.current.focus(); input.current.select(); }
      function outside(e) { if (ref.current && !ref.current.contains(e.target) && button.current && !button.current.contains(e.target)) close(false); }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(true); return; }
        if (e.key !== 'Tab' || !ref.current) return;
        var nodes = ref.current.querySelectorAll('button,input'), first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      function reposition() { close(false); }
      document.addEventListener('mousedown', outside);
      document.addEventListener('keydown', key, true);
      window.addEventListener('resize', reposition);
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', reposition); };
    }, [open]);
    function show(e) {
      if (open) { close(false); return; }
      var r = e.currentTarget.getBoundingClientRect();
      setPosition({left:Math.max(8,Math.min(r.right - 300,innerWidth - 308)),top:Math.max(8,Math.min(r.bottom + 6,innerHeight - 300))});
      setValue(max ? String(Math.round(max / 60000 * 100) / 100) : ''); setError(''); setOpen(true);
    }
    function save(e) {
      e.preventDefault();
      try { A.limits.set(page,b,value.trim() ? Number(value) : NaN); close(true); A.setStatus('Task time limit saved.'); }
      catch (err) { setError(err.message); }
    }
    return h`<${U.Fragment}>
      <button ref=${button} type='button' class=${'task-limit-button' + (max ? '' : ' unset')} aria-label=${max ? 'Edit task time limit: ' + A.timer.format(max,false) : 'Set task time limit'} aria-haspopup='dialog' aria-expanded=${String(open)} title='Time limit · Orange at 80% · Red at 100%' onMouseDown=${function(e){e.preventDefault();}} onClick=${show}>${max ? A.timer.format(max,false) + ' limit' : 'Set limit'}</button>
      ${open ? h`<section ref=${ref} class='timer-pop limit-dialog' role='dialog' aria-modal='true' aria-label='Task time limit' style=${{top:position.top+'px',left:position.left+'px'}}>
        <div class='timer-pop-head'><h2>Task time limit</h2><button type='button' class='timer-pop-close' aria-label='Close time limit' onClick=${function(){close(true);}}>×</button></div>
        <p>Applies to total tracked time for this task, across all sessions. Orange at 80%; red at 100%. The timer keeps running.</p>
        <form class='timer-edit' onSubmit=${save}>
          <label>Limit in minutes<input ref=${input} type='number' min='0.02' max='525600' step='any' inputmode='decimal' value=${value} onInput=${function(e){setValue(e.target.value);setError('');}} /></label>
          ${error ? h`<div class='timer-error' role='alert'>${error}</div>` : null}
          <div class='timer-edit-actions'><button type='submit' class='btn'>Save limit</button>${max ? h`<button type='button' class='btn' onClick=${function(){A.limits.clear(page,b);close(true);A.setStatus('Task time limit removed.');}}>Remove limit</button>` : null}<button type='button' class='btn' onClick=${function(){close(true);}}>Cancel</button></div>
        </form>
      </section>` : null}
    <//>`;
  };
  /* Keep the existing timer component and its state; append a separate limit control. */
  A.TodoTimer = function TodoTimerWithLimit(props) {
    var node = Original(props);
    var children = node.props.children;
    node.props.children = [children, h`<${A.TaskLimit} key='task-limit' page=${props.page} b=${props.b} />`];
    return node;
  };
})();
