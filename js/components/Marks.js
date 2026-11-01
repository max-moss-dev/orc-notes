window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect;

  /* To-do checkboxes and bullet dots sit here, outside the editable surface, on the page text's left edge (the left of #blocks), level with their lines. */
  function place() {
    var box = document.querySelector('.marks'), hs = document.getElementById('blocks');
    if (!box || !hs) return;
    var x0 = hs.offsetLeft;
    Array.prototype.forEach.call(box.children, function (m) {
      var el = A.dom.byId(m.getAttribute('data-for'));
      var vis = el ? '' : 'hidden';
      if (m.style.visibility !== vis) m.style.visibility = vis;
      if (!el) return;
      var dot = m.classList.contains('dot');
      var t = (el.offsetTop + (dot ? 9 : 4)) + 'px', l = (x0 + (dot ? 7 : 1)) + 'px';
      if (m.style.top !== t) m.style.top = t;
      if (m.style.left !== l) m.style.left = l;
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
    var list = page.blocks.filter(function (b) { return b.type === 'todo' || b.type === 'bul'; });
    return h`<div class='marks'>${list.map(function (b) {
      if (b.type === 'bul') return h`<span key=${b.id + ':dot'} class='dot' data-for=${b.id} aria-hidden='true'></span>`;
      return h`<input key=${b.id + ':todo'} type='checkbox' data-for=${b.id} checked=${!!b.checked} aria-label=${'Done: ' + ((b.text || '').trim() || 'To-do')}
        onMouseDown=${function (e) { e.preventDefault(); }}
        onChange=${function (e) { b.checked = e.target.checked; A.act.touch(page); }} />`;
    })}</div>`;
  };
})();
