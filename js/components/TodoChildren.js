window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  A.TodoChildren = function BlockChildren(props) {
    var page = props.page, b = props.b, ref = U.useRef(null);
    var count = A.tree.descendants(page, b.id).length;
    function place() {
      var box = ref.current, row = A.dom.byId(b.id);
      if (!box) return;
      box.hidden = !row || !count;
      if (!row || !count) return;
      var position = A.rowControlPosition(row);
      /* Leave four pixels between the disclosure hit area and task highlight. */
      var left = (position.origin - 32) + 'px', top = position.top + 'px';
      if (box.style.left !== left) box.style.left = left;
      if (box.style.top !== top) box.style.top = top;
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var host = document.getElementById('blocks');
      var ro = host && window.ResizeObserver ? new ResizeObserver(place) : null;
      if (ro) ro.observe(host);
      window.addEventListener('resize', place);
      return function () {
        if (ro) ro.disconnect();
        window.removeEventListener('resize', place);
      };
    }, [b.id, page.id, count]);
    if (!count) return null;
    return h`<div ref=${ref} class='child-controls'><button type='button' class='child-fold' aria-label=${(b.collapsed ? 'Expand' : 'Collapse') + ' nested blocks'} aria-expanded=${!b.collapsed} title=${(b.collapsed ? 'Expand ' : 'Collapse ') + count + ' nested blocks'} onMouseDown=${function (e) { e.preventDefault(); }} onClick=${function () { A.tree.toggle(page, b); }}><svg viewBox='0 0 16 16' aria-hidden='true'><path d=${b.collapsed ? 'M6 4l4 4-4 4' : 'M4 6l4 4 4-4'}/></svg></button></div>`;
  };
})();
