window.App = window.App || {};
(function () {
  var A = App;
  A.dom = {
    byId: function (id) { return document.querySelector("[data-id='" + id + "']"); },
    caretOffset: function (el) {
      var s = getSelection();
      if (!s.rangeCount) return 0;
      var r = s.getRangeAt(0);
      if (!el.contains(r.endContainer)) return 0;
      var pre = document.createRange();
      pre.selectNodeContents(el);
      pre.setEnd(r.endContainer, r.endOffset);
      return pre.toString().length;
    },
    focus: function (el, pos) {
      var host = el.closest ? el.closest('#blocks') : null;
      if (el.hasAttribute('tabindex')) { el.focus(); return; }
      if (host) { if (document.activeElement !== host) host.focus(); } else if (document.activeElement !== el) el.focus();
      if (!host && el.getAttribute('contenteditable') !== 'true') return;
      var n = pos === 'start' ? 0 : (pos === undefined || pos === 'end') ? Infinity : pos;
      /* Empty blocks hold only a <br>: the caret goes in the block element at offset 0. */
      var tn = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null;
      var node = tn || el, off = tn ? Math.min(n, tn.length) : 0;
      var s = getSelection();
      if (s.rangeCount && s.isCollapsed) {
        var cur = s.getRangeAt(0);
        if (cur.startContainer === node && cur.startOffset === off) {
          if (host && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
          return;
        }
      }
      var r = document.createRange();
      r.setStart(node, off);
      r.collapse(true);
      s.removeAllRanges(); s.addRange(r);
      if (host && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    },
    imageFrom: function (list) {
      return Array.prototype.find.call(list || [], function (f) { return /^image\//.test(f.type); }) || null;
    },
    anchorId: function () {
      var sp = A.sel.span();
      if (sp) return sp.z.id;
      var el = document.activeElement, row = el && el.closest ? el.closest('#blocks [data-id]') : null;
      if (row) return row.getAttribute('data-id');
      var p = A.act.active();
      return p.blocks[p.blocks.length - 1].id;
    }
  };
})();
