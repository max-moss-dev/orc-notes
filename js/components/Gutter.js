window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useState = U.useState, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect, useRef = U.useRef;

  /* The block row at a pointer height, or null over the title or below the page body. */
  function rowAt(y) {
    var hs = document.getElementById('blocks');
    if (!hs) return null;
    var box = hs.getBoundingClientRect();
    if (y < box.top || y > box.bottom + 8) return null;
    var rows = hs.children, last = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r.hasAttribute('data-id')) continue;
      last = r;
      if (r.getBoundingClientRect().bottom >= y) return r.getAttribute('data-id');
    }
    return last ? last.getAttribute('data-id') : null;
  }
  /* The row under the pointer: its own element first, the pointer height as a fallback (gutter, margins). */
  function rowOf(e) {
    var t = e.target, el = t && t.nodeType === 1 && t.closest ? t.closest('[data-id]') : null;
    var hs = document.getElementById('blocks');
    if (el && hs && el.parentNode === hs) return el.getAttribute('data-id');
    return rowAt(e.clientY);
  }

  /* Adds an empty line below (or reuses an empty text line) and opens the block menu on it; typing filters the menu. */
  function addAfter(page, id) {
    var i = page.blocks.findIndex(function (x) { return x.id === id; });
    if (i < 0) return;
    var b = page.blocks[i];
    var target = b.type === 'p' && !b.text ? b : A.blk('p', '');
    S.menuOff = null;
    S.focus = { id: target.id, pos: 'start', then: function () {
      var el = A.dom.byId(target.id);
      if (el) A.menu.open(target.id, el, '', true);
    } };
    if (target === b) A.emit(); else A.act.insert(page, i + 1, target);
  }

  function place(btn, id) {
    var el = id ? A.dom.byId(id) : null;
    if (!btn || !el) return;
    var cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight);
    if (!lh) lh = (parseFloat(cs.fontSize) || 15) * 1.5;
    var c = el.classList.contains('img-wrap') ? 14 : (parseFloat(cs.paddingTop) || 0) + lh / 2;
    var t = Math.round(el.offsetTop + c - 11) + 'px', l = (el.offsetLeft - 28) + 'px';
    if (btn.style.top !== t) btn.style.top = t;
    if (btn.style.left !== l) btn.style.left = l;
  }

  A.Gutter = function Gutter(props) {
    var page = props.page;
    var st = useState(null), id = st[0], setId = st[1];
    var ref = useRef(null);
    useEffect(function () { setId(null); }, [page.id]);
    useEffect(function () {
      var pg = ref.current && ref.current.parentNode;
      if (!pg) return;
      var host = (pg.closest && pg.closest('main')) || pg;
      function move(e) { setId(rowOf(e)); }
      function leave() { setId(null); }
      function key(e) { if (e.target && e.target.closest && e.target.closest('#blocks')) setId(null); }
      host.addEventListener('mousemove', move);
      host.addEventListener('mouseleave', leave);
      host.addEventListener('keydown', key);
      return function () {
        host.removeEventListener('mousemove', move);
        host.removeEventListener('mouseleave', leave);
        host.removeEventListener('keydown', key);
      };
    }, []);
    useLayoutEffect(function () { place(ref.current, id); });
    var on = !!id && page.blocks.some(function (b) { return b.id === id; });
    return h`<button ref=${ref} type='button' class=${'gutter-add' + (on ? ' on' : '')} tabindex='-1' title='Add a block below' aria-label='Add a block below'
      onMouseDown=${function (e) { e.preventDefault(); }}
      onClick=${function () { addAfter(page, id); }}>
      <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 5v14M5 12h14'/></svg>
    </button>`;
  };
})();
