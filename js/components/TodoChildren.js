window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  A.TodoChildren = function TodoChildren(props) {
    var page = props.page, b = props.b, ref = U.useRef(null);
    var count = A.tree.descendants(page, b.id).length;
    function place() {
      var box = ref.current, row = A.dom.byId(b.id);
      if (!box) return;
      box.hidden = !row || !count;
      if (!row || !count) return;
      var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
      var top = Math.round(row.offsetTop + (parseFloat(cs.paddingTop) || 0) + line / 2 - 11) + 'px';
      /* Compensate for the active background extending six pixels left. */
      var left = (row.offsetLeft - (row.classList.contains('active') ? 42 : 48)) + 'px';
      if (box.style.top !== top) box.style.top = top;
      if (box.style.left !== left) box.style.left = left;
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      if (!count) return;
      var host = document.getElementById('blocks');
      var ro = host && window.ResizeObserver ? new ResizeObserver(place) : null;
      if (ro) ro.observe(host);
      window.addEventListener('resize', place);
      return function () { if (ro) ro.disconnect(); window.removeEventListener('resize', place); };
    }, [b.id, page.id, count]);
    /* An empty container would intercept clicks on the adjacent timer button. */
    if (!count) return null;
    return h`<div ref=${ref} class='child-controls'>
      <button type='button' class='child-fold' aria-label=${(b.collapsed ? 'Expand' : 'Collapse') + ' children: ' + (b.text || 'To-do')} aria-expanded=${String(!b.collapsed)} title=${(b.collapsed ? 'Expand ' : 'Collapse ') + count + ' nested blocks'} onMouseDown=${function (e) { e.preventDefault(); }} onClick=${function () { A.tree.toggle(page, b); }}><svg viewBox='0 0 16 16' aria-hidden='true'><path d=${b.collapsed ? 'M6 4l4 4-4 4' : 'M4 6l4 4 4-4'} /></svg></button>
    </div>`;
  };
})();
