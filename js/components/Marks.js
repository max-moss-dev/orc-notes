window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect;

  /* To-do checkboxes sit here, outside the editable surface, lined up with their blocks at the title's left edge. */
  function place() {
    var box = document.querySelector('.marks');
    if (!box) return;
    Array.prototype.forEach.call(box.children, function (inp) {
      var el = A.dom.byId(inp.getAttribute('data-for'));
      var vis = el ? '' : 'hidden';
      if (inp.style.visibility !== vis) inp.style.visibility = vis;
      if (!el) return;
      var t = (el.offsetTop + 7) + 'px', l = (el.offsetLeft + 1) + 'px';
      if (inp.style.top !== t) inp.style.top = t;
      if (inp.style.left !== l) inp.style.left = l;
    });
  }
  A.placeMarks = place;

  A.Marks = function Marks(props) {
    var page = props.page;
    useLayoutEffect(function () { place(); });
    useEffect(function () {
      var hs = document.getElementById('blocks'), ro = null;
      if (hs && window.ResizeObserver) { ro = new ResizeObserver(function () { place(); }); ro.observe(hs); }
      window.addEventListener('resize', place);
      return function () { if (ro) ro.disconnect(); window.removeEventListener('resize', place); };
    }, []);
    var todos = page.blocks.filter(function (b) { return b.type === 'todo'; });
    return h`<div class='marks'>${todos.map(function (b) {
      return h`<input key=${b.id} type='checkbox' data-for=${b.id} checked=${!!b.checked} aria-label=${'Done: ' + ((b.text || '').trim() || 'To-do')}
        onMouseDown=${function (e) { e.preventDefault(); }}
        onChange=${function (e) { b.checked = e.target.checked; A.act.touch(page); }} />`;
    })}</div>`;
  };
})();
