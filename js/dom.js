window.App = window.App || {};
(function () {
  var A = App;

  /* A block whose text is empty or ends with a line break closes with exactly one <br>: WebKit then shows the empty last line and draws the caret on it. Other blocks hold no <br>. */
  function wantsBr(text) { return !text || text.charAt(text.length - 1) === '\n'; }
  function brs(el) { return Array.prototype.slice.call(el.querySelectorAll('br')); }
  function shaped(el, text) {
    var list = brs(el);
    if (!wantsBr(text)) return list.length === 0;
    return list.length === 1 && el.lastChild === list[0];
  }
  /* The DOM spot of character n. Right after a line break the caret goes to the start of the next text, or before the closing <br>, never at the end of the line above. */
  function locate(el, n) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), t, last = null;
    while ((t = w.nextNode())) {
      if (n < t.length || (n === t.length && t.data.charAt(t.length - 1) !== '\n')) return { node: t, off: n };
      n -= t.length; last = t;
    }
    var lc = el.lastChild;
    if (lc && lc.nodeName === 'BR') return { node: el, off: el.childNodes.length - 1 };
    if (last) return { node: last, off: last.length };
    return { node: el, off: 0 };
  }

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
    /* Writes text into a block only when text or shape differ, so the node holding the caret is not replaced needlessly. */
    fill: function (el, text) {
      if (el.textContent === text && shaped(el, text)) return;
      el.textContent = text;
      if (wantsBr(text)) el.appendChild(document.createElement('br'));
    },
    /* After typing: fixes only the <br>s and leaves the text nodes (and an IME composition) alone. Returns true when it changed something. */
    tidy: function (el, text) {
      if (shaped(el, text)) return false;
      var want = wantsBr(text);
      brs(el).forEach(function (br) { if (!(want && br === el.lastChild)) br.parentNode.removeChild(br); });
      if (want && !(el.lastChild && el.lastChild.nodeName === 'BR')) el.appendChild(document.createElement('br'));
      return true;
    },
    wantsBr: wantsBr,
    /* Places the caret first and focuses second: focusing the surface first parks the caret at the start of the page body. */
    focus: function (el, pos) {
      /* Images, dividers and tables are focused as one object: the text caret is cleared so only their ring shows. */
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
      var loc = locate(el, n), node = loc.node, off = loc.off;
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
