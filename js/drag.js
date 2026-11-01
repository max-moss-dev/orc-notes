window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var D = A.drag = { active: false }, st = null;

  function host() { return document.getElementById('blocks'); }
  function rows() {
    var hs = host();
    return hs ? Array.prototype.filter.call(hs.children, function (r) { return r.hasAttribute('data-id'); }) : [];
  }
  /* The gap nearest the pointer: 0 is above the first row, rows.length below the last. */
  function slot(y) {
    var rs = rows();
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i].getBoundingClientRect();
      if (y < r.top + r.height / 2) return i;
    }
    return rs.length;
  }
  function showLine(to) {
    var ln = document.querySelector('.drop-line'), hs = host(), rs = rows();
    if (!ln || !hs || !st) return;
    if (!rs.length || to === st.from || to === st.from + 1) { ln.classList.remove('on'); return; }
    var y;
    if (to === 0) y = rs[0].offsetTop - 4;
    else {
      var prev = rs[to - 1], bottom = prev.offsetTop + prev.offsetHeight;
      y = to < rs.length ? (bottom + rs[to].offsetTop) / 2 - 1 : bottom + 2;
    }
    var t = Math.round(y) + 'px', l = hs.offsetLeft + 'px', w = hs.offsetWidth + 'px';
    if (ln.style.top !== t) ln.style.top = t;
    if (ln.style.left !== l) ln.style.left = l;
    if (ln.style.width !== w) ln.style.width = w;
    ln.classList.add('on');
  }
  function edgeScroll(y) {
    var m = document.querySelector('main');
    if (!m) return;
    var r = m.getBoundingClientRect();
    if (y < r.top + 48) m.scrollTop -= 12;
    else if (y > r.bottom - 48) m.scrollTop += 12;
  }
  function srcEl() { return st ? A.dom.byId(st.id) : null; }

  function onMove(e) {
    if (!st) return;
    e.preventDefault();
    if (!st.moved) {
      if (Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) < 4) return;
      st.moved = true; D.active = true;
      document.body.classList.add('dragging');
      var el = srcEl();
      if (el) el.setAttribute('data-drag', '');
    }
    edgeScroll(e.clientY);
    st.to = slot(e.clientY);
    showLine(st.to);
  }
  function finish() {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('mouseup', onUp, true);
    document.removeEventListener('keydown', onKey, true);
    document.body.classList.remove('dragging');
    var ln = document.querySelector('.drop-line');
    if (ln) ln.classList.remove('on');
    var el = srcEl();
    if (el) el.removeAttribute('data-drag');
    var s = st;
    st = null; D.active = false;
    return s;
  }
  function onUp(e) {
    if (!st) return;
    e.preventDefault();
    var s = finish();
    if (!s.moved) { if (s.click) s.click(); return; }
    var i = s.page.blocks.findIndex(function (b) { return b.id === s.id; });
    if (i < 0) return;
    if (D.moveTo(s.page, i, s.to > i ? s.to - 1 : s.to)) A.setStatus('Block moved. Cmd+Z moves it back.');
  }
  function onKey(e) {
    if (e.key === 'Escape' && st) { e.preventDefault(); e.stopPropagation(); finish(); }
  }

  /* Moves one block in the page data; it is one undo step. Kept ids keep their DOM nodes. */
  D.moveTo = function (page, from, to) {
    to = Math.max(0, Math.min(to, page.blocks.length - 1));
    if (to === from || from < 0) return false;
    var b = page.blocks.splice(from, 1)[0];
    page.blocks.splice(to, 0, b);
    A.act.touch(page);
    return true;
  };

  /* Starts on mousedown on the drag handle. A press without movement counts as a click. */
  D.start = function (e, page, id, click) {
    if (e.button !== 0 || st) return;
    e.preventDefault();
    var from = page.blocks.findIndex(function (b) { return b.id === id; });
    if (from < 0) return;
    st = { page: page, id: id, from: from, to: from, x: e.clientX, y: e.clientY, moved: false, click: click };
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('mouseup', onUp, true);
    document.addEventListener('keydown', onKey, true);
  };

  /* Cmd+Shift+Up/Down moves the line with the caret, or the selected image, divider or table. Table cells keep the key for text selection. */
  document.addEventListener('keydown', function (e) {
    if (!S.loaded || st || !e.shiftKey || e.altKey || !(e.metaKey || e.ctrlKey)) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    var t = e.target, hs = host();
    if (!hs || !t || !hs.contains(t) || t.tagName === 'INPUT') return;
    var page = A.act.active(), id = null, pos;
    if (t.parentNode === hs && t.hasAttribute('tabindex')) id = t.getAttribute('data-id');
    else {
      var sp = A.sel.span();
      if (sp && sp.a.id === sp.z.id) {
        id = sp.a.id;
        var el = A.dom.byId(id);
        pos = el && el.classList.contains('block') ? A.dom.caretOffset(el) : undefined;
      }
    }
    if (!id) return;
    var i = page.blocks.findIndex(function (b) { return b.id === id; });
    if (i < 0) return;
    e.preventDefault();
    S.focus = { id: id, pos: pos };
    if (!D.moveTo(page, i, i + (e.key === 'ArrowUp' ? -1 : 1))) S.focus = null;
  });
})();
