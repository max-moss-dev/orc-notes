window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  function host() { return document.getElementById('blocks'); }
  function textOff(own, node, off) {
    var r = document.createRange();
    r.selectNodeContents(own);
    r.setEnd(node, off);
    return r.toString().length;
  }
  /* Maps a DOM boundary to {id, off}: the block it is in and the character offset. Blocks are direct children of #blocks. */
  function resolve(node, offset, isEnd) {
    var hs = host();
    if (!hs || !node || !hs.contains(node)) return null;
    var el = node.nodeType === 3 ? node.parentNode : node;
    var own = el.closest('[data-id]');
    if (own && hs.contains(own)) {
      return { id: own.getAttribute('data-id'), off: own.classList.contains('block') ? textOff(own, node, offset) : (isEnd ? 1 : 0) };
    }
    var rows = hs.children, row;
    if (!rows.length) return null;
    if (el === hs) {
      var k = isEnd ? offset - 1 : offset;
      row = rows[Math.max(0, Math.min(k, rows.length - 1))];
    } else {
      row = el;
      while (row && row.parentNode !== hs) row = row.parentNode;
    }
    var t = row && (row.hasAttribute('data-id') ? row : row.querySelector('[data-id]'));
    if (!t) return null;
    return { id: t.getAttribute('data-id'), off: isEnd ? Infinity : 0 };
  }

  A.sel = {
    span: function () {
      var s = getSelection();
      if (!s.rangeCount) return null;
      var r = s.getRangeAt(0);
      var a = resolve(r.startContainer, r.startOffset, false), z = resolve(r.endContainer, r.endOffset, true);
      return a && z ? { a: a, z: z, collapsed: r.collapsed } : null;
    },
    blockEl: function () {
      var sp = A.sel.span();
      if (!sp) return null;
      var el = A.dom.byId(sp.z.id);
      return el && el.classList.contains('block') ? el : null;
    },
    /* Deletes a selection that spans several blocks in the page data, then runs then() at the caret. Images, dividers and tables inside it go too. */
    deleteSelection: function (then) {
      var sp = A.sel.span();
      if (!sp) return false;
      var p = A.act.active();
      var i1 = p.blocks.findIndex(function (b) { return b.id === sp.a.id; });
      var i2 = p.blocks.findIndex(function (b) { return b.id === sp.z.id; });
      if (i1 < 0 || i2 < 0 || i1 === i2) return false;
      var s = p.blocks[i1], e = p.blocks[i2];
      var sObj = A.isObj(s.type), eObj = A.isObj(e.type);
      var so = sObj ? 0 : Math.min(sp.a.off, s.text.length);
      var eo = eObj ? 0 : Math.min(sp.z.off, e.text.length);
      var tail = eObj ? '' : e.text.slice(eo);
      p.blocks.splice(i1 + 1, i2 - i1).forEach(function (b) {
        if (b.type === 'img' && b.src) A.api.deleteImage(b.src).catch(function () {});
      });
      if (sObj) {
        if (s.type === 'img' && s.src) A.api.deleteImage(s.src).catch(function () {});
        s.type = 'p'; s.src = ''; s.text = tail; delete s.rows;
      } else s.text = s.text.slice(0, so) + tail;
      s.checked = s.type === 'todo' ? s.checked : false;
      s.rev = (s.rev || 0) + 1;
      S.focus = { id: s.id, pos: so, then: then };
      A.act.touch(p);
      return true;
    }
  };
})();
