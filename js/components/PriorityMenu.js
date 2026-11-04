window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.SlashMenu;
  var paths = {
    next:'M5 6h10M5 12h7M5 18h5M16 11v8M12 15h8',
    limit:'M9 3h6M12 3v3M18 7l2-2M12 10v5l3 2M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    turn:'M4 7h12l-3-3M16 7l-3 3M20 17H8l3-3M8 17l3 3',
    p:'M4 5h16M12 5v15M8 20h8',
    h1:'M3 5v14M12 5v14M3 12h9M17 9l3-2v12',
    h2:'M3 5v14M11 5v14M3 12h8M16 9c0-3 6-3 6 0 0 2-6 5-6 9h6',
    h3:'M3 5v14M11 5v14M3 12h8M16 7h6l-4 5c6-1 5 7-1 6',
    todo:'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M8 12l3 3 5-6',
    bul:'M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11',
    num:'M3 4h2v5M3 9h4M3 14c0-2 4-2 4 0 0 1-4 3-4 5h4M11 6h10M11 17h10',
    quote:'M9 6H4v7h5V6M9 13c0 4-2 5-4 5M20 6h-5v7h5V6M20 13c0 4-2 5-4 5',
    callout:'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 3H9l-1-3',
    code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
    table:'M3 4h18v16H3V4M3 9h18M9 4v16M15 4v16M3 15h18',
    hr:'M3 12h18',
    img:'M3 4h18v16H3V4M3 17l6-6 4 4 3-3 5 5M16 8h.01',
    link:'M10 13l4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0'
  };
  function icon(kind) {
    return U.html`<svg class='menu-icon' viewBox='0 0 24 24' aria-hidden='true'><path d=${paths[kind] || paths.p}/></svg>`;
  }
  function label(kind, text) {
    return U.html`<span class='menu-icon-label'>${icon(kind)}<span class='menu-label-text'>${text}</span></span>`;
  }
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
    var choices = buttons(node.props.children).map(function (choice) {
      var props = Object.assign({}, choice.props);
      props.children = label(choice.key, choice.props.children);
      return U.h('button', Object.assign({key:choice.key}, props));
    });
    var actions = [];
    function prevent(event) { event.preventDefault(); }
    function assign() {
      try {
        A.store.menu = null;
        var priority = A.priorities.next(page, b);
        A.setStatus('Priority ' + priority + ' assigned.');
      } catch (error) { A.setStatus('Could not assign priority: ' + error.message, true); }
    }
    if (b.type === 'todo') {
      var value = A.priorities.number(b), assigned = value !== null;
      actions.push(U.html`<button key='next-priority' type='button' role='menuitem' disabled=${assigned || !!b.checked} title=${assigned ? 'This task already has priority ' + value : b.checked ? 'Reopen this task to assign a priority' : 'Add this task to the end of the priority queue'} onMouseDown=${prevent} onClick=${assign}>${label('next','Next priority' + (assigned ? ' · ' + value : ''))}</button>`);
      actions.push(U.html`<button key='set-limit' type='button' role='menuitem' onMouseDown=${prevent} onClick=${function (event) {
        var rect = event.currentTarget.getBoundingClientRect();
        A.store.menu = null;
        window.dispatchEvent(new CustomEvent('notes:set-task-limit', {detail:{pageId:page.id,blockId:b.id,left:rect.left,top:rect.bottom}}));
        A.emit();
      }}>${label('limit', A.limits.get(b) ? 'Edit time limit' : 'Set time limit')}</button>`);
    }
    actions.push(U.html`<div key='turn-submenu' ref=${ref} class=${'turn-submenu' + (expanded ? ' expanded' : '')} onMouseEnter=${placeSubmenu} onFocusIn=${placeSubmenu}>
      <button type='button' class='turn-trigger' role='menuitem' aria-haspopup='menu' aria-expanded=${expanded ? 'true' : 'false'} onMouseDown=${prevent} onClick=${function () { setExpanded(!expanded); }}>${label('turn','Turn into')}<svg class='submenu-chevron' viewBox='0 0 16 16' aria-hidden='true'><path d='m6 4 4 4-4 4'/></svg></button>
      <div class='turn-panel' role='menu' aria-label='Turn into'>${choices}</div>
    </div>`);
    node.props.class = 'menu context-menu';
    node.props.children = actions;
    return node;
  };
})();