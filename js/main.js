window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, render = U.render, useState = U.useState, useEffect = U.useEffect;
  var pasteSeen = false;

  function Root() {
    var t = useState(0), setTick = t[1];
    useEffect(function () {
      var f = function () { setTick(function (n) { return n + 1; }); };
      A.subscribe(f);
      return function () { A.unsubscribe(f); };
    }, []);
    if (S.error) {
      return h`<div class='boot' role='alert'><div>Could not load notes: ${S.error}</div>
        <button class='btn' onClick=${A.init}>Try again</button></div>`;
    }
    if (!S.loaded) return h`<div class='boot'>Loading notes…</div>`;
    return h`<div class='app'><${A.Sidebar} />
      ${S.view === 'tasks' ? h`<${A.Tasks} />` : h`<${A.Editor} /><${A.SlashMenu} />`}
    </div>`;
  }

  function mdLine(l) { return A.md.parse(l.replace(/^\s+/, '')); }

  /* Insert pasted text at the caret; extra lines become new blocks, and lines starting with '- ', '1. ', '[] ' or '# ' get that block type. In a code block the text stays in one block. */
  A.pasteText = function (el, text) {
    var sp = A.sel.span();
    if (sp && !sp.collapsed && sp.a.id !== sp.z.id) {
      A.sel.deleteSelection(function () { var e2 = A.sel.blockEl(); if (e2) A.pasteText(e2, text); });
      return;
    }
    var sel = getSelection();
    if (sel.rangeCount && !sel.isCollapsed) document.execCommand('delete');
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var p = A.act.active(), id = el.getAttribute('data-id');
    var b = id ? p.blocks.find(function (x) { return x.id === id; }) : null;
    if (b && b.type === 'code' && lines.length > 1) {
      var o = A.dom.caretOffset(el), all = lines.join('\n');
      b.text = b.text.slice(0, o) + all + b.text.slice(o); b.rev++;
      A.act.touch(p);
      A.act.focus(b.id, o + all.length);
      return;
    }
    if (lines.length === 1 || !b || A.isObj(b.type)) { document.execCommand('insertText', false, lines.join(' ')); return; }
    var i = p.blocks.indexOf(b), off = A.dom.caretOffset(el), rest = b.text.slice(off);
    var type = (b.type === 'todo' || b.type === 'bul' || b.type === 'num') ? b.type : 'p';
    var first = !b.text && b.type === 'p' ? mdLine(lines[0]) : null;
    if (first) { b.type = first.type; b.checked = first.checked; lines[0] = first.text; }
    b.text = b.text.slice(0, off) + lines[0]; b.rev++;
    var nbs = lines.slice(1).map(function (l) {
      var m = mdLine(l);
      return m ? A.blk(m.type, m.text, m.checked) : A.blk(type, l);
    });
    var last = nbs[nbs.length - 1], at = last.text.length;
    last.text += rest;
    p.blocks.splice.apply(p.blocks, [i + 1, 0].concat(nbs));
    A.act.touch(p);
    A.act.focus(last.id, at);
  };

  /* The title, or the block under the caret inside the shared #blocks surface. */
  function editableOf(t) {
    if (!t || !t.closest || t.closest('[contenteditable=false]')) return null;
    var e = t.closest('[contenteditable=true]');
    return e && e.id === 'blocks' ? A.sel.blockEl() : e;
  }
  function isField(t) { return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }
  function fail(e) { A.setStatus('Cannot paste: ' + ((e && e.message) || e), true); }
  function textInto(target, text) {
    var el = editableOf(target);
    if (!el || !text) return;
    A.pasteText(el, text);
  }

  /* Reads the clipboard directly when the web view never delivers a paste event after Cmd+V. */
  function fallbackPaste(target) {
    var cb = navigator.clipboard;
    if (!cb) { fail(new Error('this view has no clipboard access')); return; }
    if (!cb.read) {
      if (cb.readText) cb.readText().then(function (t) { textInto(target, t); }).catch(fail);
      return;
    }
    cb.read().then(function (items) {
      var k, j, types;
      for (k = 0; k < items.length; k++) {
        types = items[k].types;
        for (j = 0; j < types.length; j++) {
          if (/^image[/]/.test(types[j])) return items[k].getType(types[j]).then(function (blob) { A.pasteImage(blob); });
        }
      }
      for (k = 0; k < items.length; k++) {
        if (items[k].types.indexOf('text/plain') !== -1) {
          return items[k].getType('text/plain').then(function (blob) { return blob.text(); }).then(function (t) { textInto(target, t); });
        }
      }
      throw new Error('the clipboard is empty');
    }).catch(fail);
  }

  /* One paste handler for the whole page: images anywhere, plain text in editable fields. */
  document.addEventListener('paste', function (e) {
    pasteSeen = true;
    if (!S.loaded || S.view === 'tasks') return;
    var cd = e.clipboardData, file = null;
    if (cd) {
      var items = cd.items || [];
      for (var k = 0; k < items.length && !file; k++) {
        if (items[k].kind === 'file' && /^image[/]/.test(items[k].type)) file = items[k].getAsFile();
      }
      file = file || A.dom.imageFrom(cd.files);
    }
    if (file) { e.preventDefault(); e.stopPropagation(); A.pasteImage(file); return; }
    var el = editableOf(e.target);
    if (el) {
      e.preventDefault();
      A.pasteText(el, (cd || window.clipboardData).getData('text/plain'));
    }
  }, true);

  /* Undo and redo work on the page data (js/history.js), also when started from the Edit menu. Search, URL and table fields keep their own. */
  document.addEventListener('beforeinput', function (e) {
    var t = e.inputType;
    if ((t !== 'historyUndo' && t !== 'historyRedo') || isField(e.target)) return;
    e.preventDefault();
    if (!S.loaded) return;
    if (t === 'historyUndo') A.history.undo(); else A.history.redo();
  }, true);

  document.addEventListener('mousedown', function (e) {
    if (S.menu && !(e.target.closest && e.target.closest('.menu'))) A.menu.close();
  });
  document.addEventListener('keydown', function (e) {
    if (!S.loaded) return;
    var key = (e.key || '').toLowerCase(), mod = (e.metaKey || e.ctrlKey) && !e.altKey;
    if (S.view === 'notes' && mod && (key === 'z' || key === 'y') && !e.isComposing && !isField(e.target)) {
      e.preventDefault();
      if (e.shiftKey || key === 'y') A.history.redo(); else A.history.undo();
      return;
    }
    if (mod && !e.shiftKey && key === 'n') { e.preventDefault(); A.newPage(); return; }
    if (mod && !e.shiftKey && key === 'v') {
      var target = document.activeElement;
      if (isField(target)) return;
      pasteSeen = false;
      setTimeout(function () { if (!pasteSeen) fallbackPaste(target); }, 150);
      return;
    }
    if (e.key === 'Escape' && S.sideOpen) { S.sideOpen = false; A.emit(); }
  });

  render(h`<${Root} />`, document.getElementById('app'));
  A.registerTools();
  A.init().then(() => A.taskCapture?.sync());
})();
