window.App = window.App || {};
(function () {
  var A = App, S = A.store;

  /* Markdown-style line prefixes: '- ' or '* ' bullet, '[] ' to-do ('[x] ' done), '# ' and '## ' headings. */
  function parseMd(s) {
    var m = /^([-*•]|\[[ xX]?\]|#{1,2})[ \u00a0]/.exec(s || '');
    if (!m) return null;
    var k = m[1], r = { text: s.slice(m[0].length), len: m[0].length, checked: false };
    if (k === '#') r.type = 'h1';
    else if (k === '##') r.type = 'h2';
    else if (k.charAt(0) === '[') { r.type = 'todo'; r.checked = /x/i.test(k); }
    else r.type = 'bul';
    return r;
  }
  A.md = { parse: parseMd };

  function ctx() {
    var sp = A.sel.span();
    if (!sp) return null;
    var p = A.act.active();
    var b = p.blocks.find(function (x) { return x.id === sp.z.id; });
    return b ? { p: p, sp: sp, b: b } : null;
  }
  function multi(sp) { return !!sp && !sp.collapsed && sp.a.id !== sp.z.id; }

  /* Empty block: exactly one <br>. Block with text: no <br> at all. */
  function normalize(el, text) {
    var kids = el.childNodes;
    if (!text) {
      if (kids.length === 1 && kids[0].nodeName === 'BR') return;
      el.textContent = '';
      el.appendChild(document.createElement('br'));
      A.dom.focus(el, 'start');
      return;
    }
    Array.prototype.slice.call(el.querySelectorAll('br')).forEach(function (br) { br.parentNode.removeChild(br); });
  }

  /* Typing a prefix like '- ' at the start of a text line changes its type. It is its own undo step, so Cmd+Z brings the typed '- ' back. */
  function shortcut(p, b, el, e) {
    if (b.type !== 'p' || (e.inputType && e.inputType !== 'insertText')) return false;
    var md = parseMd(b.text);
    if (!md || A.dom.caretOffset(el) !== md.len) return false;
    b.type = md.type; b.text = md.text; b.checked = md.checked; b.rev++;
    A.menu.close();
    S.focus = { id: b.id, pos: 'start' };
    A.act.touch(p);
    return true;
  }

  function onInput(e) {
    if (e.target !== e.currentTarget) return;
    var c = ctx();
    if (!c || c.b.type === 'img') return;
    var b = c.b, el = A.dom.byId(b.id);
    if (!el) return;
    b.text = el.textContent;
    normalize(el, b.text);
    A.history.typing = b.id;
    A.act.touch(c.p);
    A.history.typing = null;
    if (shortcut(c.p, b, el, e)) return;
    var M = S.menu;
    if (M && M.plain && M.id === b.id) {
      var q = b.text.replace(/^[/]/, '');
      if (q.length <= 24 && /^[a-z0-9 -]*$/i.test(q)) A.menu.open(b.id, el, q); else A.menu.close();
      return;
    }
    var m = /^[/]([a-z0-9-]*)$/i.exec(b.text);
    if (!m) { if (S.menuOff === b.id) S.menuOff = null; A.menu.close(); }
    else if (S.menuOff !== b.id) A.menu.open(b.id, el, m[1]);
  }

  /* Edits over several blocks are done on the page data, so blocks merge instead of the browser mangling the DOM. Undo and redo are handled in main.js. */
  function onBeforeInput(e) {
    var t = e.inputType || '';
    if (t === 'insertCompositionText') return;
    if (/^(history|format)/.test(t) || t === 'insertFromDrop') { e.preventDefault(); return; }
    var sp = A.sel.span();
    if (!multi(sp)) return;
    e.preventDefault();
    if (t === 'insertText' && e.data) {
      var d = e.data;
      A.sel.deleteSelection(function () { document.execCommand('insertText', false, d); });
      return;
    }
    if (/^delete/.test(t) || t === 'insertParagraph' || t === 'insertLineBreak') A.sel.deleteSelection();
  }

  function onKeyDown(e) {
    if (e.target !== e.currentTarget) return;
    var M = S.menu;
    if (M) {
      var items = A.menu.items();
      if (items.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); A.menu.move(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (items.length && e.key === 'Enter') { e.preventDefault(); A.menu.choose(items[Math.min(M.index, items.length - 1)].type); return; }
      if (e.key === 'Escape') { e.preventDefault(); S.menuOff = M.id; A.menu.close(); return; }
      if (M.plain && e.key === 'Backspace') {
        var mb = A.act.active().blocks.find(function (x) { return x.id === M.id; });
        if (mb && !mb.text) { e.preventDefault(); A.menu.close(); return; }
      }
    }
    if (e.isComposing) return;
    var c = ctx();
    if (!c || c.b.type === 'img') return;
    var p = c.p, b = c.b, sp = c.sp, el = A.dom.byId(b.id), i = p.blocks.indexOf(b);
    if (!el) return;

    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (b.type === 'todo') { b.checked = !b.checked; A.act.touch(p); }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (multi(sp)) { A.sel.deleteSelection(); return; }
      if (!sp.collapsed) document.execCommand('delete');
      if (!b.text && b.type !== 'p') { b.type = 'p'; b.rev++; A.act.touch(p); A.act.focus(b.id, 'start'); return; }
      var off = A.dom.caretOffset(el), rest = b.text.slice(off);
      b.text = b.text.slice(0, off); b.rev++;
      var nb = A.blk((b.type === 'todo' || b.type === 'bul') ? b.type : 'p', rest, false);
      A.act.insert(p, i + 1, nb);
      A.act.focus(nb.id, 'start');
      return;
    }
    if (e.key === 'Backspace' && sp.collapsed && A.dom.caretOffset(el) === 0) {
      if (b.type !== 'p') { e.preventDefault(); b.type = 'p'; b.rev++; A.act.touch(p); A.act.focus(b.id, 'start'); return; }
      if (i > 0) {
        e.preventDefault();
        var prev = p.blocks[i - 1];
        if (prev.type === 'img') {
          if (!b.text) A.act.remove(p, i);
          A.act.focus(prev.id);
          return;
        }
        var at = prev.text.length;
        prev.text += b.text; prev.rev++;
        p.blocks.splice(i, 1);
        A.act.touch(p);
        A.act.focus(prev.id, at);
      }
      return;
    }
    if (e.key === 'Delete' && sp.collapsed && A.dom.caretOffset(el) === b.text.length) {
      var nx = p.blocks[i + 1];
      if (!nx) return;
      e.preventDefault();
      if (nx.type === 'img') return;
      var len = b.text.length;
      b.text += nx.text; b.rev++;
      p.blocks.splice(i + 1, 1);
      A.act.touch(p);
      A.act.focus(b.id, len);
    }
  }

  A.keys = { onInput: onInput, onBeforeInput: onBeforeInput, onKeyDown: onKeyDown };
})();
