window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var LIMIT = 200, GAP = 1200, RUN = 5000;
  var books = {}, before = null;

  function rowsOf(b) { return b.type === 'table' ? (b.rows || []) : undefined; }
  /* One snapshot per page state: title and blocks without render counters. Tables keep their cell rows; callouts their icon, code its language, and to-dos their timer state. */
  function snap(p) {
    return JSON.stringify({ title: p.title, blocks: p.blocks.map(function (b) {
      return { id: b.id, type: b.type, text: b.text || '', checked: !!b.checked, src: b.src || '', rows: rowsOf(b), icon: b.icon || '', lang: b.lang || '', spent: Number(b.spent) || 0, startedAt: Number(b.startedAt) || 0 };
    }) });
  }
  function same(o, x) {
    return o.type === x.type && (o.text || '') === x.text && !!o.checked === x.checked && (o.src || '') === x.src && JSON.stringify(rowsOf(o)) === JSON.stringify(x.rows) && (o.icon || '') === (x.icon || '') && (o.lang || '') === (x.lang || '') && (Number(o.spent) || 0) === (Number(x.spent) || 0) && (Number(o.startedAt) || 0) === (Number(x.startedAt) || 0);
  }
  function caretNow() {
    try {
      var ae = document.activeElement;
      if (ae && ae.id === 'title') return { id: 'title', pos: A.dom.caretOffset(ae) };
      if (ae && ae.parentNode && ae.parentNode.id === 'blocks' && ae.hasAttribute('tabindex')) return { id: ae.getAttribute('data-id') };
      var sp = A.sel.span();
      return sp ? { id: sp.a.id, pos: sp.a.off } : null;
    } catch (e) { return null; }
  }
  function book(p) {
    return books[p.id] || (books[p.id] = { undo: [], redo: [], cur: snap(p), at: 0, run: 0, typing: null });
  }

  /* Called by act.touch after every change. Typing in one block without a pause is one undo step. */
  function record(p) {
    var bk = books[p.id];
    if (!bk) { book(p); return; }
    var s = snap(p);
    if (s === bk.cur) return;
    var now = Date.now(), t = H.typing;
    var merge = !!t && bk.typing === t && now - bk.at < GAP && now - bk.run < RUN;
    if (!merge) {
      bk.undo.push({ s: bk.cur, caret: before });
      if (bk.undo.length > LIMIT) bk.undo.shift();
      bk.run = now;
    }
    bk.redo = [];
    bk.cur = s; bk.at = now; bk.typing = t || null;
  }

  /* Puts a snapshot back. Kept block ids keep their DOM nodes; rev bumps make Block rewrite changed text. */
  function restore(p, s) {
    var d = JSON.parse(s), prev = p.blocks, byId = {}, first = -1;
    prev.forEach(function (b) { byId[b.id] = b; });
    p.blocks = d.blocks.map(function (x, i) {
      var o = byId[x.id];
      if (first < 0 && (!o || prev[i] !== o || !same(o, x))) first = i;
      var nb = { id: x.id, type: x.type, text: x.text, checked: x.checked, src: x.src, rev: (o ? o.rev || 0 : 0) + 1 };
      if (x.rows) nb.rows = x.rows;
      if (x.icon) nb.icon = x.icon;
      if (x.lang) nb.lang = x.lang;
      if (x.spent) nb.spent = x.spent;
      if (x.startedAt) nb.startedAt = x.startedAt;
      return nb;
    });
    if (first < 0) first = Math.min(prev.length, p.blocks.length) - 1;
    var titled = p.title !== d.title;
    if (titled) { p.title = d.title; p.rev = (p.rev || 0) + 1; }
    return { first: Math.max(0, first), titled: titled };
  }

  function step(from, to, word) {
    var p = A.act.active();
    if (!p) return false;
    var bk = book(p), e = bk[from].pop();
    if (!e) { A.setStatus('Nothing to ' + word); return false; }
    bk[to].push({ s: bk.cur, caret: caretNow() });
    var r = restore(p, e.s);
    bk.cur = e.s; bk.typing = null; bk.at = 0;
    S.menu = null; S.iconMenu = null;
    p.updated = Date.now();
    var c = e.caret;
    var ok = c && (c.id === 'title' || p.blocks.some(function (b) { return b.id === c.id; }));
    if (ok) S.focus = { id: c.id, pos: c.pos };
    else if (r.titled) S.focus = { id: 'title', pos: 'end' };
    else S.focus = { id: p.blocks[r.first].id, pos: 'end' };
    A.save(); A.emit();
    return true;
  }

  var H = A.history = {
    typing: null,
    ensure: book,
    record: record,
    undo: function () { return step('undo', 'redo', 'undo'); },
    redo: function () { return step('redo', 'undo', 'redo'); }
  };

  /* The caret just before a key press or click is where undo puts it back. */
  function mark() { before = caretNow(); }
  document.addEventListener('keydown', mark, true);
  document.addEventListener('mousedown', mark, true);
})();
