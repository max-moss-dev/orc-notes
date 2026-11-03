window.App = window.App || {};
(function () {
  var A = App, S = A.store, U = window.OrcUI, h = U.html;
  function rowAt(y) {
    var host = document.getElementById('blocks'); if (!host) return null;
    var bounds = host.getBoundingClientRect(); if (y < bounds.top || y > bounds.bottom + 8) return null;
    var last = null;
    for (var i = 0; i < host.children.length; i++) {
      var row = host.children[i]; if (!row.hasAttribute('data-id')) continue;
      last = row; if (row.getBoundingClientRect().bottom >= y) return row.getAttribute('data-id');
    }
    return last ? last.getAttribute('data-id') : null;
  }
  function rowOf(e) {
    var t = e.target, row = t && t.closest ? t.closest('[data-id]') : null;
    var host = document.getElementById('blocks');
    return row && host && row.parentNode === host ? row.getAttribute('data-id') : rowAt(e.clientY);
  }
  function addAfter(page, id) {
    var i = page.blocks.findIndex(function (b) { return b.id === id; }); if (i < 0) return;
    var b = page.blocks[i], target = b.type === 'p' && !b.text ? b : A.blk('p', '');
    S.menuOff = null;
    S.focus = { id: target.id, pos: 'start', then: function () { var el = A.dom.byId(target.id); if (el) A.menu.open(target.id, el, '', true); } };
    if (target === b) A.emit(); else A.act.insert(page, i + 1, target);
  }
  function place(box, id, page) {
    var row = id ? A.dom.byId(id) : null; if (!box || !row) return;
    var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
    var center = row.classList.contains('hr-wrap') ? row.offsetHeight / 2 : row.hasAttribute('tabindex') ? 14 : (parseFloat(cs.paddingTop) || 0) + line / 2;
    var todo = row.classList.contains('todo');
    /* The active background extends six pixels left of the ordinary row. */
    var origin = todo ? row.offsetLeft - (row.classList.contains('active') ? 20 : 26) : row.offsetLeft;
    var hasChildren = todo && A.tree && A.tree.descendants(page, id).length > 0;
    var gap = todo ? (hasChildren ? 28 : 6) : 8;
    var top = Math.round(row.offsetTop + center - 11) + 'px';
    var left = (origin - box.offsetWidth - gap) + 'px';
    if (box.style.top !== top) box.style.top = top;
    if (box.style.left !== left) box.style.left = left;
  }
  function icon(kind) {
    if (kind === 'grip') return h`<svg viewBox='0 0 24 24' aria-hidden='true' class='fill'><circle cx='9' cy='6' r='1.6'/><circle cx='15' cy='6' r='1.6'/><circle cx='9' cy='12' r='1.6'/><circle cx='15' cy='12' r='1.6'/><circle cx='9' cy='18' r='1.6'/><circle cx='15' cy='18' r='1.6'/></svg>`;
    if (kind === 'del') return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'/></svg>`;
    if (kind === 'play') return h`<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4.5 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25A.75.75 0 0 1 4.5 13.25z'/></svg>`;
    if (kind === 'stop') return h`<svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg>`;
    return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 5v14M5 12h14'/></svg>`;
  }
  function noFocus(e) { e.preventDefault(); }
  A.Gutter = function Gutter(props) {
    var page = props.page, st = U.useState(null), id = st[0], setId = st[1];
    var armedState = U.useState(null), armed = armedState[0], setArmed = armedState[1];
    var menuState = U.useState(null), menu = menuState[0], setMenu = menuState[1];
    var ref = U.useRef(null), menuRef = U.useRef(null), plusRef = U.useRef(null), timer = U.useRef(null), menuLive = U.useRef(null);
    menuLive.current = menu;
    function disarm() { clearTimeout(timer.current); setArmed(null); }
    U.useEffect(function () { setId(null); setMenu(null); disarm(); }, [page.id]);
    U.useEffect(function () { if (armed && armed !== id) disarm(); }, [id]);
    U.useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
    U.useEffect(function () {
      var pg = ref.current && ref.current.parentNode, main = pg && pg.closest('main'); if (!main) return;
      function move(e) {
        if (A.drag.active || menuLive.current || (ref.current && ref.current.contains(e.target))) return;
        if (ref.current && ref.current.contains(document.activeElement)) return;
        setId(rowOf(e));
      }
      function leave() { if (!A.drag.active && !menuLive.current && !(ref.current && ref.current.contains(document.activeElement))) setId(null); }
      function key(e) { if (e.target && e.target.closest && e.target.closest('#blocks')) setId(null); }
      main.addEventListener('mousemove', move); main.addEventListener('mouseleave', leave); main.addEventListener('keydown', key);
      return function () { main.removeEventListener('mousemove', move); main.removeEventListener('mouseleave', leave); main.removeEventListener('keydown', key); };
    }, []);
    U.useLayoutEffect(function () { place(ref.current, id, page); });
    U.useEffect(function () {
      function reposition() { place(ref.current, id, page); }
      var host = document.getElementById('blocks');
      var observer = host && window.ResizeObserver ? new ResizeObserver(reposition) : null;
      if (observer) observer.observe(host);
      window.addEventListener('resize', reposition);
      return function () { if (observer) observer.disconnect(); window.removeEventListener('resize', reposition); };
    }, [id, page.id]);
    U.useEffect(function () {
      if (!menu) return;
      function close(restore) { setMenu(null); if (restore && plusRef.current) plusRef.current.focus(); }
      function outside(e) { if (menuRef.current && !menuRef.current.contains(e.target) && !(ref.current && ref.current.contains(e.target))) close(false); }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
        if (e.key === 'Tab' && menuRef.current) {
          var buttons = menuRef.current.querySelectorAll('button'), first = buttons[0], last = buttons[buttons.length - 1];
          if (!first || !last) return;
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      function dismiss() { close(false); }
      document.addEventListener('mousedown', outside); document.addEventListener('keydown', key, true);
      document.addEventListener('scroll', dismiss, true); window.addEventListener('resize', dismiss);
      var first = menuRef.current && menuRef.current.querySelector('button'); if (first) first.focus();
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key, true); document.removeEventListener('scroll', dismiss, true); window.removeEventListener('resize', dismiss); };
    }, [menu]);
    var b = id ? page.blocks.find(function (x) { return x.id === id; }) : null;
    function onDel() {
      if (!b) return;
      if (armed !== b.id) { disarm(); setArmed(b.id); timer.current = setTimeout(function () { setArmed(null); }, 3000); return; }
      disarm(); setMenu(null); var i = page.blocks.indexOf(b); if (i < 0) return;
      setId(null); A.act.remove(page, i); A.setStatus('Block deleted. Cmd+Z brings it back.');
    }
    function onGrip(e) {
      if (!b) return;
      var bid = b.id, obj = A.isObj(b.type), box = ref.current;
      A.drag.start(e, page, bid, function () {
        if (obj) { A.act.focus(bid); return; }
        var r = box ? box.getBoundingClientRect() : { left: 8, bottom: 8 };
        A.menu.openCtx(bid, r.left, r.bottom + 4);
      });
    }
    function onAdd(e) {
      if (!b) return;
      if (b.type !== 'todo') { addAfter(page, b.id); return; }
      if (menu) { setMenu(null); return; }
      A.menu.close();
      var r = e.currentTarget.getBoundingClientRect();
      setMenu({ id: b.id, left: Math.max(8, Math.min(r.left, innerWidth - 208)), top: Math.max(8, Math.min(r.bottom + 4, innerHeight - 128)) });
    }
    function choose(type) {
      var parent = menu && page.blocks.find(function (x) { return x.id === menu.id; }); setMenu(null);
      if (!parent) return;
      if (type === 'below') addAfter(page, parent.id); else A.tree.add(page, parent, type);
    }
    var timerTitle = b && b.startedAt ? 'Stop timer' : 'Start timer';
    return h`<${U.Fragment}>
      <div ref=${ref} class=${'gutter' + (b ? ' on' : '')} role='group' aria-label='Block actions'>
        <button type='button' class=${'g-btn g-del' + (b && armed === b.id ? ' armed' : '')} title=${b && armed === b.id ? 'Click again to delete' : 'Delete block'} aria-label=${b && armed === b.id ? 'Confirm delete block' : 'Delete block'} onMouseDown=${noFocus} onClick=${onDel}>${icon('del')}</button>
        <button ref=${plusRef} type='button' class='g-btn' title=${b && b.type === 'todo' ? 'Add block, subtask or image' : 'Add a block below'} aria-label=${b && b.type === 'todo' ? 'Add block, subtask or image' : 'Add a block below'} aria-expanded=${menu ? 'true' : 'false'} onMouseDown=${noFocus} onClick=${onAdd}>${icon('add')}</button>
        <button type='button' class='g-btn g-grip' data-cursor='grab' title='Drag to move. Click to change type.' aria-label='Move block or change type' onMouseDown=${onGrip} onKeyDown=${function (e) { if ((e.key === 'Enter' || e.key === ' ') && b) { e.preventDefault(); if (A.isObj(b.type)) A.act.focus(b.id); else { var r = e.currentTarget.getBoundingClientRect(); A.menu.openCtx(b.id, r.left, r.bottom + 4); } } }}>${icon('grip')}</button>
        ${b && b.type === 'todo' ? h`<button type='button' class=${'g-btn g-timer' + (b.startedAt ? ' running' : '')} title=${timerTitle} aria-label=${timerTitle + ': ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${noFocus} onClick=${function () { A.timer.toggle(page, b); }}>${icon(b.startedAt ? 'stop' : 'play')}</button>` : null}
      </div>
      <div class='drop-line' aria-hidden='true'></div>
      ${menu ? h`<div ref=${menuRef} class='child-menu row-add-menu' role='dialog' aria-label='Add to this to-do' style=${{ top: menu.top + 'px', left: menu.left + 'px' }}><button type='button' onClick=${function () { choose('below'); }}>Add block below</button><button type='button' onClick=${function () { choose('todo'); }}>Add subtask inside</button><button type='button' onClick=${function () { choose('img'); }}>Add image inside</button></div>` : null}
    <//>`;
  };
})();
