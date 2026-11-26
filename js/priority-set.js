window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, Original = A.SlashMenu;

  A.priorities.set = function (page, block, position) {
    if (!block || block.type !== 'todo' || page.blocks.indexOf(block) === -1) throw new Error('Choose a to-do row.');
    if (block.checked) throw new Error('Reopen this to-do before assigning a priority.');
    var ordered = page.blocks.map(function (item, index) { return {block:item,index:index}; }).filter(function (item) {
      return item.block !== block && item.block.type === 'todo' && !item.block.checked && A.priorities.number(item.block) !== null;
    }).sort(function (a, b) {
      return A.priorities.number(a.block) - A.priorities.number(b.block) || a.index - b.index;
    }).map(function (item) { return item.block; });
    var n = Number(position), max = ordered.length + 1;
    if (!Number.isInteger(n) || n < 1 || n > max) throw new Error('Enter a whole number from 1 to ' + max + '.');
    ordered.splice(n - 1, 0, block);
    ordered.forEach(function (item, index) { item.priority = index + 1; });
    A.act.touch(page);
    return n;
  };

  A.SlashMenu = function MenuWithPrioritySet() {
    var node = Original(), menu = A.store.menu, page = A.act.active();
    var state = U.useState(null), dialog = state[0], setDialog = state[1];
    var valueState = U.useState(''), value = valueState[0], setValue = valueState[1];
    var errorState = U.useState(''), error = errorState[0], setError = errorState[1];
    var input = U.useRef(null), panel = U.useRef(null), previous = U.useRef(null);
    U.useEffect(function () {
      if (!dialog) return;
      if (input.current) { input.current.focus(); input.current.select(); }
      function key(event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); return; }
        if (event.key !== 'Tab' || !panel.current) return;
        var items = panel.current.querySelectorAll('input,button:not(:disabled)');
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      document.addEventListener('keydown', key, true);
      return function () { document.removeEventListener('keydown', key, true); };
    }, [dialog]);
    function close() {
      setDialog(null); setError('');
      var target = previous.current;
      requestAnimationFrame(function () { if (target && target.isConnected) target.focus({preventScroll:true}); });
    }
    function show(event, block) {
      var rect = event.currentTarget.getBoundingClientRect();
      var count = page.blocks.filter(function (item) { return item !== block && item.type === 'todo' && !item.checked && A.priorities.number(item) !== null; }).length;
      previous.current = A.dom.byId(block.id);
      setValue(String(A.priorities.number(block) || count + 1)); setError('');
      setDialog({pageId:page.id,blockId:block.id,max:count + 1,left:Math.max(8,Math.min(rect.left,innerWidth - 308)),top:Math.max(8,Math.min(rect.bottom + 6,innerHeight - 240))});
      A.store.menu = null; A.emit();
    }
    function save(event) {
      event.preventDefault();
      try {
        var p = A.act.find(dialog.pageId), b = p && p.blocks.find(function (item) { return item.id === dialog.blockId; });
        if (!p || !b) throw new Error('This task is no longer available.');
        var position = A.priorities.set(p,b,value.trim() ? Number(value) : NaN);
        close(); A.setStatus('Priority ' + position + ' assigned. Cmd+Z undoes.');
      } catch (err) { setError(err.message); }
    }
    if (node && menu && menu.ctx && page) {
      var block = page.blocks.find(function (item) { return item.id === menu.id; });
      if (block && block.type === 'todo') {
        var children = [].concat(node.props.children || []);
        var button = h`<button key='set-priority' type='button' role='menuitem' disabled=${!!block.checked} title=${block.checked ? 'Reopen this task to assign a priority' : 'Choose a position in the priority queue'} onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function (event) { show(event,block); }}><span class='menu-icon-label'><svg class='menu-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M4 6h10M4 12h7M4 18h7M18 7v10M15 10l3-3 3 3'/></svg><span class='menu-label-text'>Set priority…</span></span></button>`;
        var at = children.findIndex(function (child) { return child && child.key === 'next-priority'; });
        children.splice(at < 0 ? 0 : at + 1, 0, button); node.props.children = children;
      }
    }
    return h`<${U.Fragment}>${node}${dialog ? h`<section ref=${panel} class='timer-pop priority-set-dialog' role='dialog' aria-modal='true' aria-label='Set priority' style=${{left:dialog.left+'px',top:dialog.top+'px'}}><div class='timer-pop-head'><h2>Set priority</h2><button type='button' class='timer-pop-close' aria-label='Close' onClick=${close}>×</button></div><p>Choose a position from 1 to ${dialog.max}. Other priorities move to make room.</p><form onSubmit=${save}><label>Priority number<input ref=${input} type='number' min='1' max=${dialog.max} step='1' required value=${value} onInput=${function (event) { setValue(event.target.value); setError(''); }} /></label>${error ? h`<p class='priority-error' role='alert'>${error}</p>` : null}<div class='priority-set-actions'><button type='submit' class='btn'>Set priority</button><button type='button' class='btn' onClick=${close}>Cancel</button></div></form></section>` : null}<//>`;
  };
})();
