window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var MULTI = { code: 1, quote: 1, callout: 1 };

  /* Markdown-style line prefixes: '- ' bullet, '1. ' numbered, '[] ' to-do ('[x] ' done), '# ' '## ' '### ' headings, '> ' quote, '``` ' code. '---' makes a divider. */
  function parseMd(s) {
    var m = /^([-*•]|\[[ xX]?\]|#{1,3}|[0-9]{1,3}[.)]|>|```)[ \u00a0]/.exec(s || '');
    if (!m) return null;
    var k = m[1], r = { text: s.slice(m[0].length), len: m[0].length, checked: false };
    if (k === '#') r.type = 'h1';
    else if (k === '##') r.type = 'h2';
    else if (k === '###') r.type = 'h3';
    else if (k.charAt(0) === '[') { r.type = 'todo'; r.checked = /x/i.test(k); }
    else if (k === '>') r.type = 'quote';
    else if (k === '```') r.type = 'code';
    else if (/^[0-9]/.test(k)) r.type = 'num';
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

  /* Keeps the closing <br> rule of js/dom.js after the browser edits a line. When it had to change, the caret is put back at the same character so it sits on the right line. */
  function normalize(el, text) {
    var o = A.dom.caretOffset(el);
    if (!A.dom.tidy(el, text)) return;
    if (A.dom.wantsBr(text)) A.dom.focus(el, text ? o : 'start');
  }

  /* Typing a prefix like '- ' at the start of a text line changes its type. It is its own undo step, so Cmd+Z brings the typed prefix back. */
  function shortcut(p, b, el, e) {
    if (b.type !== 'p' || (e.inputType && e.inputType !== 'insertText')) return false;
    if (b.text === '---' && A.dom.caretOffset(el) === 3) {
      b.type = 'hr'; b.text = ''; b.rev++;
      var nb = A.blk('p', '');
      p.blocks.splice(p.blocks.indexOf(b) + 1, 0, nb);
      A.menu.close();
      S.focus = { id: nb.id, pos: 'start' };
      A.act.touch(p);
      return true;
    }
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
    if (!c || A.isObj(c.b.type)) return;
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

  function toText(p, b) {
    if (b.type === 'todo' && A.timer) A.timer.stopBlock(b);
    b.type = 'p'; b.rev++; A.act.touch(p); A.act.focus(b.id, 'start');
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
    if (!c || A.isObj(c.b.type)) return;
    var p = c.p, b = c.b, sp = c.sp, el = A.dom.byId(b.id), i = p.blocks.indexOf(b);
    if (!el) return;
    var mod = e.metaKey || e.ctrlKey;

    if (e.key === 'Tab' && b.type === 'code' && !mod && !e.altKey) {
      e.preventDefault();
      if (!multi(sp)) document.execCommand('insertText', false, '  ');
      return;
    }
    /* Cmd+Enter: toggles a to-do, otherwise starts a new text line below (the way out of a code block). */
    if (e.key === 'Enter' && mod) {
      e.preventDefault();
      if (b.type === 'todo') {
        b.checked = !b.checked;
        if (b.checked && A.timer) A.timer.stopBlock(b);
        A.act.touch(p);
        return;
      }
      var below = A.act.insert(p, i + 1, A.blk('p', ''));
      A.act.focus(below.id, 'start');
      return;
    }
    /* Quote, callout and code keep several lines: Enter adds a line break. Shift+Enter does that in any block. */
    if (e.key === 'Enter' && (MULTI[b.type] || e.shiftKey)) {
      e.preventDefault();
      if (multi(sp)) { A.sel.deleteSelection(); return; }
      if (!sp.collapsed) document.execCommand('delete');
      if (!e.shiftKey && !b.text) { toText(p, b); return; }
      var o = A.dom.caretOffset(el);
      /* Enter on the empty last line of a quote or callout leaves it: that empty line goes and a text line starts below. */
      if (!e.shiftKey && b.type !== 'code' && o === b.text.length && b.text.charAt(o - 1) === '\n') {
        b.text = b.text.slice(0, -1); b.rev++;
        var out = A.act.insert(p, i + 1, A.blk('p', ''));
        A.act.focus(out.id, 'start');
        return;
      }
      b.text = b.text.slice(0, o) + '\n' + b.text.slice(o); b.rev++;
      A.act.touch(p);
      A.act.focus(b.id, o + 1);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (multi(sp)) { A.sel.deleteSelection(); return; }
      if (!sp.collapsed) document.execCommand('delete');
      if (!b.text && b.type !== 'p') { toText(p, b); return; }
      var off = A.dom.caretOffset(el), rest = b.text.slice(off);
      b.text = b.text.slice(0, off); b.rev++;
      var keep = b.type === 'todo' || b.type === 'bul' || b.type === 'num';
      var nb = A.blk(keep ? b.type : 'p', rest, false);
      A.act.insert(p, i + 1, nb);
      A.act.focus(nb.id, 'start');
      return;
    }
    if (e.key === 'Backspace' && sp.collapsed && A.dom.caretOffset(el) === 0) {
      if (b.type !== 'p') { e.preventDefault(); toText(p, b); return; }
      if (i > 0) {
        e.preventDefault();
        var prev = p.blocks[i - 1];
        if (A.isObj(prev.type)) {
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
      if (A.isObj(nx.type)) return;
      var len = b.text.length;
      b.text += nx.text; b.rev++;
      p.blocks.splice(i + 1, 1);
      A.act.touch(p);
      A.act.focus(b.id, len);
    }
  }

  A.keys = { onInput: onInput, onBeforeInput: onBeforeInput, onKeyDown: onKeyDown };
})();
