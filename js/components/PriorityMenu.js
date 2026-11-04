window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.SlashMenu;

  /* htm preserves mapped children as nested arrays. Walk those arrays before filtering. */
  function buttons(children, out) {
    out = out || [];
    if (Array.isArray(children)) children.forEach(function (child) { buttons(child, out); });
    else if (children && children.type === 'button') out.push(children);
    return out;
  }

  A.SlashMenu = function ContextMenu() {
    var node = Original(), menu = A.store.menu, page = A.act.active();
    var state = U.useState(false), expanded = state[0], setExpanded = state[1];
    var ref = U.useRef(null);
    U.useEffect(function () { setExpanded(false); }, [menu && menu.id, menu && menu.ctx]);
    function placeSubmenu() {
      var wrap = ref.current;
      if (!wrap) return;
      var panel = wrap.querySelector('.turn-panel');
      if (!panel) return;
      var rect = wrap.getBoundingClientRect();
      var width = Math.min(220, innerWidth - 16);
      wrap.classList.toggle('sub-left', rect.right + width > innerWidth - 8);
      panel.style.marginTop = '0px';
      var bounds = panel.getBoundingClientRect();
      if (!bounds.height) return;
      var shift = Math.min(0, innerHeight - 8 - bounds.bottom);
      shift = Math.max(shift, 8 - bounds.top);
      panel.style.marginTop = Math.round(shift) + 'px';
    }
    U.useLayoutEffect(placeSubmenu);
    U.useEffect(function () {
      if (!menu || !menu.ctx) return;
      window.addEventListener('resize', placeSubmenu);
      return function () { window.removeEventListener('resize', placeSubmenu); };
    }, [menu]);
    var b = menu && menu.ctx && page && page.blocks.find(function (item) { return item.id === menu.id; });
    if (!node || !b) return node;
    var choices = buttons(node.props.children);
    var actions = [];
    function prevent(event) { event.preventDefault(); }
    function assign(zero) {
      try {
        A.store.menu = null;
        var priority = zero ? A.priorities.zero(page, b) : A.priorities.next(page, b);
        A.setStatus('Priority ' + priority + ' assigned.');
      } catch (error) { A.setStatus('Could not assign priority: ' + error.message, true); }
    }
    if (b.type === 'todo') {
      var value = A.priorities.number(b), assigned = value !== null;
      actions.push(U.html`<button key='next-priority' type='button' role='menuitem' disabled=${assigned || !!b.checked} title=${assigned ? 'This task already has priority ' + value : b.checked ? 'Reopen this task to assign a priority' : 'Add this task to the end of the priority queue'} onMouseDown=${prevent} onClick=${function () { assign(false); }}>Next priority${assigned ? ' · ' + value : ''}</button>`);
      actions.push(U.html`<button key='zero-priority' type='button' role='menuitem' disabled=${value === 0 || !!b.checked} onMouseDown=${prevent} onClick=${function () { assign(true); }}>Set priority 0</button>`);
      actions.push(U.html`<button key='set-limit' type='button' role='menuitem' onMouseDown=${prevent} onClick=${function (event) {
        var rect = event.currentTarget.getBoundingClientRect();
        A.store.menu = null;
        window.dispatchEvent(new CustomEvent('notes:set-task-limit', {detail:{pageId:page.id,blockId:b.id,left:rect.left,top:rect.bottom}}));
        A.emit();
      }}>${A.limits.get(b) ? 'Edit limit' : 'Set limit'}</button>`);
    }
    actions.push(U.html`<div key='turn-submenu' ref=${ref} class=${'turn-submenu' + (expanded ? ' expanded' : '')} onMouseEnter=${placeSubmenu} onFocusIn=${placeSubmenu}>
      <button type='button' class='turn-trigger' role='menuitem' aria-haspopup='menu' aria-expanded=${expanded ? 'true' : 'false'} onMouseDown=${prevent} onClick=${function () { setExpanded(!expanded); }}>Turn into<svg viewBox='0 0 16 16' aria-hidden='true'><path d='m6 4 4 4-4 4'/></svg></button>
      <div class='turn-panel' role='menu' aria-label='Turn into'>${choices}</div>
    </div>`);
    node.props.class = 'menu context-menu';
    node.props.children = actions;
    return node;
  };
})();
