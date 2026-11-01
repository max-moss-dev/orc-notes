window.App = window.App || {};
(function () {
  var A = App;
  A.dom = {
    byId: function (id) { return document.querySelector('[data-id=' + JSON.stringify(String(id)) + ']'); },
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
    /* Places the caret first and focuses second: focusing the surface first parks the caret at the start of the page body. */
    focus: function (el, pos) {
      /* Images are focused as one object: the text caret is cleared so only the image ring shows. */
      if (el.hasAttribute('tabindex')) {
        var cur = getSelection();
        if (cur.rangeCount) cur.removeAllRanges();
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
        if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
        return;
      }
      var host = el.closest ? el.closest('#blocks') : null;
      if (!host && el.getAttribute('contenteditable') !== 'true') return;
      var target = host || el;
      var n = pos === 'start' ? 0 : (pos === undefined || pos === 'end') ? Infinity : pos;
      /* Empty blocks hold only a <br>: the caret goes in the block element at offset 0. */
      var tn = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null;
      var node = tn || el, off = tn ? Math.min(n, tn.length) : 0;
      var s = getSelection();
      /* A line whose type just changed (Text to Heading) keeps its node and offset; WebKit keeps drawing the old caret size until the selection is set again. */
      var cls = el.className || '', stale = el.getAttribute('data-caret') !== cls;
      if (stale) el.setAttribute('data-caret', cls);
      function at() {
        if (!s.rangeCount || !s.isCollapsed) return false;
        var c = s.getRangeAt(0);
        return c.startContainer === node && c.startOffset === off;
      }
      function put() {
        var r = document.createRange();
        r.setStart(node, off);
        r.collapse(true);
        s.removeAllRanges(); s.addRange(r);
      }
      if (stale || !at()) put();
      if (document.activeElement !== target) {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
        if (!at()) put();
      }
      if (stale && window.requestAnimationFrame) {
        requestAnimationFrame(function () { if (document.activeElement === target && at()) put(); });
      }
      if (host && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    },
    imageFrom: function (list) {
      return Array.prototype.find.call(list || [], function (f) { return /^image[/]/.test(f.type); }) || null;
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
