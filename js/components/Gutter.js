window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  function icon(kind) {
    var paths = {del:'M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3',add:'M12 5v14M5 12h14',grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01'};
    return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d=${paths[kind]}/></svg>`;
  }
  A.Gutter = function Gutter(props) {
    var page = props.page, ids = U.useState(null), id = ids[0], setId = ids[1];
    var menus = U.useState(null), menu = menus[0], setMenu = menus[1];
    var arms = U.useState(false), armed = arms[0], setArmed = arms[1];
    var ref = U.useRef(null), pop = U.useRef(null), plus = U.useRef(null), timer = U.useRef(null), live = U.useRef({});
    var hover = U.useRef(null);
    live.current = {id:id, menu:menu};
    var block = page.blocks.find(function (item) { return item.id === id; });
    function place() {
      var box = ref.current, row = A.dom.byId(live.current.id || '');
      if (!box || !row) return;
      var position = A.rowControlPosition(row);
      var gap = A.tree.descendants(page, row.getAttribute('data-id')).length ? 28 : 6;
      box.style.left = Math.max(8, position.origin - box.offsetWidth - gap) + 'px';
      box.style.top = position.top + 'px';
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var box = ref.current;
      var main = box && (box.closest('main') || box.closest('.page'));
      var host = main && main.querySelector('#blocks');
      if (!host) return;
      function select(event) {
        var target = event.target;
        if (target && target.nodeType === 3) target = target.parentElement;
        if (A.drag.active || live.current.menu || !target || !target.closest) return;
        var pointer = event.type !== 'focusin';
        if (target.closest('.gutter,.child-menu,.timer-pop,.menu')) return;
        var marked = target.closest('[data-for]');
        var row = marked ? A.dom.byId(marked.getAttribute('data-for')) : target.closest('#blocks > [data-id]');
        if (!row && event.type === 'mousemove') {
          var bounds = host.getBoundingClientRect();
          if (event.clientY >= bounds.top && event.clientY <= bounds.bottom + 8) {
            var rows = host.querySelectorAll(':scope > [data-id]');
            for (var i = 0; i < rows.length; i++) {
              if (rows[i].getBoundingClientRect().bottom >= event.clientY) { row = rows[i]; break; }
            }
          }
        }
        if (!row || row.parentElement !== host) return;
        var rowId = row.getAttribute('data-id');
        if (pointer) hover.current = rowId;
        setId(rowId);
      }
      function selection() {
        if (hover.current || live.current.menu || (box && box.contains(document.activeElement))) return;
        var span = A.sel.span();
        if (span && page.blocks.some(function (item) { return item.id === span.z.id; })) setId(span.z.id);
      }
      function leave() { hover.current = null; selection(); }
      main.addEventListener('mouseenter', select, true);
      main.addEventListener('mouseover', select, true);
      main.addEventListener('mousemove', select, true);
      main.addEventListener('mouseleave', leave);
      main.addEventListener('focusin', select);
      document.addEventListener('selectionchange', selection);
      var observer = window.ResizeObserver ? new ResizeObserver(place) : null;
      if (observer) observer.observe(host);
      window.addEventListener('resize', place);
      selection();
      return function () {
        main.removeEventListener('mouseenter', select, true);
        main.removeEventListener('mouseover', select, true);
        main.removeEventListener('mousemove', select, true);
        main.removeEventListener('mouseleave', leave);
        main.removeEventListener('focusin', select);
        document.removeEventListener('selectionchange', selection);
        window.removeEventListener('resize', place);
        if (observer) observer.disconnect();
        hover.current = null;
        clearTimeout(timer.current);
      };
    }, [page.id]);
    U.useEffect(function () { setArmed(false); clearTimeout(timer.current); }, [id]);
    U.useEffect(function () {
      if (!menu) return;
      function close(event) {
        if (event.type === 'mousedown' && ((pop.current && pop.current.contains(event.target)) || (ref.current && ref.current.contains(event.target)))) return;
        setMenu(null);
      }
      function key(event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setMenu(null); if (plus.current) plus.current.focus(); }
        if (event.key !== 'Tab' || !pop.current) return;
        var buttons = pop.current.querySelectorAll('button'), first = buttons[0], last = buttons[buttons.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      var first = pop.current && pop.current.querySelector('button'); if (first) first.focus();
      document.addEventListener('mousedown', close); document.addEventListener('keydown', key, true);
      window.addEventListener('resize', close);
      return function () { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', close); };
    }, [menu]);
    function prevent(event) { event.preventDefault(); }
    function choose(inside) {
      var parent = page.blocks.find(function (item) { return item.id === menu.id; });
      setMenu(null); if (parent) A.insertNestedChoice(page, parent, inside);
    }
    function remove() {
      if (!block) return;
      if (!armed) { setArmed(true); timer.current = setTimeout(function () { setArmed(false); }, 3000); return; }
      A.act.remove(page, page.blocks.indexOf(block)); hover.current = null; setId(null); setArmed(false);
      A.setStatus('Block deleted. Cmd+Z brings it back.');
    }
    function change() {
      if (!block) return;
      if (A.isObj(block.type)) { A.act.focus(block.id); return; }
      var box = ref.current; if (!box) return;
      var rect = box.getBoundingClientRect(); A.menu.openCtx(block.id, rect.left, rect.bottom + 4);
    }
    return h`<${U.Fragment}>
      <div ref=${ref} class=${'gutter' + (block ? ' on' : '')} role='group' aria-label='Block actions'>
        <button type='button' class=${'g-btn g-del' + (armed ? ' armed' : '')} disabled=${!block} aria-label=${armed ? 'Confirm delete block' : 'Delete block'} title='Delete block' onMouseDown=${prevent} onClick=${remove}>${icon('del')}</button>
        <button ref=${plus} type='button' class='g-btn' disabled=${!block} aria-label='Add block' title='Add block' aria-expanded=${!!menu} onMouseDown=${prevent} onClick=${function (event) {
          if (!block) return;
          if (menu) { setMenu(null); return; }
          A.menu.close(); var r = event.currentTarget.getBoundingClientRect();
          setMenu({id:block.id,left:Math.max(8,Math.min(r.left,innerWidth-208)),top:Math.max(8,Math.min(r.bottom+4,innerHeight-104))});
        }}>${icon('add')}</button>
        <button type='button' class='g-btn g-grip' disabled=${!block} data-cursor='grab' aria-label='Move block or change type' title='Drag to move. Click to change type.' onMouseDown=${function (event) { if (block) A.drag.start(event, page, block.id, change); }} onKeyDown=${function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); change(); } }}>${icon('grip')}</button>
        ${block && block.type === 'todo' ? h`<button type='button' class=${'g-btn g-timer' + (block.startedAt ? ' running' : '')} aria-label=${block.startedAt ? 'Stop timer' : 'Start timer'} title=${block.startedAt ? 'Stop timer' : 'Start timer'} onMouseDown=${prevent} onClick=${function () { A.timer.toggle(page, block); }}><svg viewBox='0 0 16 16' aria-hidden='true'>${block.startedAt ? h`<rect x='2' y='2' width='12' height='12' rx='3'/>` : h`<path d='M4 2l9 6-9 6z'/>`}</svg></button>` : null}
      </div>
      <div class='drop-line' aria-hidden='true'></div>
      ${menu ? h`<div ref=${pop} class='child-menu row-add-menu' role='dialog' aria-label='Add block' style=${{left:menu.left+'px',top:menu.top+'px'}}>${block && A.tree.canContain(block) ? h`<button type='button' onClick=${function () { choose(true); }}>Block inside</button>` : null}<button type='button' onClick=${function () { choose(false); }}>Block after</button></div>` : null}
    <//>`;
  };
})();
