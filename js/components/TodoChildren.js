window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  A.TodoChildren = function TodoChildren(props) {
    var page = props.page, b = props.b, ref = U.useRef(null);
    var count = A.tree.descendants(page, b.id).length;
    function place() {
      var box = ref.current, row = A.dom.byId(b.id);
      if (!box) return;
      box.hidden = !row;
      if (!row) return;
      var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
      var top = Math.round(row.offsetTop + (parseFloat(cs.paddingTop) || 0) + line / 2 - 11) + 'px';
      var left = (row.offsetLeft - (b.startedAt ? 54 : 48)) + 'px';
      if (box.style.top !== top) box.style.top = top;
      if (box.style.left !== left) box.style.left = left;
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var host = document.getElementById('blocks');
      var ro = host && window.ResizeObserver ? new ResizeObserver(place) : null;
      if (ro) ro.observe(host);
      window.addEventListener('resize', place);
      return function () { if (ro) ro.disconnect(); window.removeEventListener('resize', place); };
    }, [b.id]);
    return h`<div ref=${ref} class='child-controls'>
      <button type='button' class='child-fold' disabled=${!count} aria-label=${(b.collapsed ? 'Expand' : 'Collapse') + ' children: ' + (b.text || 'To-do')} aria-expanded=${count ? String(!b.collapsed) : undefined} title=${count ? (b.collapsed ? 'Expand ' : 'Collapse ') + count + ' nested blocks' : 'No nested blocks'} onMouseDown=${function (e) { e.preventDefault(); }} onClick=${function () { A.tree.toggle(page, b); }}><svg viewBox='0 0 16 16' aria-hidden='true'><path d=${b.collapsed ? 'M6 4l4 4-4 4' : 'M4 6l4 4 4-4'} /></svg></button>
    </div>`;
  };
})();
