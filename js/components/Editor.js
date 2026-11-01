window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useState = U.useState, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect, useRef = U.useRef;

  function insertDropped(file) {
    var p = A.act.active(), last = p.blocks[p.blocks.length - 1].id;
    A.api.uploadImage(file).then(function (id) {
      var nb = A.act.insertImage(p, last, id);
      A.act.focus(nb.id);
    }).catch(function (e) { A.setStatus('Could not add image: ' + e.message, true); });
  }
  A.pasteImage = function (file) {
    var p = A.act.active(), after = A.dom.anchorId();
    A.api.uploadImage(file).then(function (id) {
      var nb = A.act.insertImage(p, after, id);
      A.act.focus(nb.id);
    }).catch(function (e) { A.setStatus('Could not add image: ' + e.message, true); });
  };

  /* Right-click on a text line: a menu to turn it into another block type. Images, dividers and tables keep the default menu. */
  function onContext(e) {
    var t = e.target, el = t && t.nodeType === 1 && t.closest ? t.closest('.block') : null;
    if (!el) return;
    e.preventDefault();
    A.menu.openCtx(el.getAttribute('data-id'), e.clientX, e.clientY);
  }
  function viewFor(type) {
    if (type === 'img') return A.ImageBlock;
    if (type === 'hr') return A.Divider;
    if (type === 'table') return A.TableBlock;
    return A.Block;
  }

  A.Editor = function Editor() {
    var p = A.act.active();
    A.history.ensure(p);
    var as = useState(false), armed = as[0], setArmed = as[1];
    var timer = useRef(null);
    var titleRef = useRef(null);
    var hostRef = useRef(null);
    var titleKey = p.id + ':' + (p.rev || 0);

    useLayoutEffect(function () { if (titleRef.current) titleRef.current.textContent = p.title; }, [titleKey]);
    useEffect(function () { setArmed(false); clearTimeout(timer.current); }, [p.id]);
    useEffect(function () {
      var el = hostRef.current;
      if (!el) return;
      el.addEventListener('beforeinput', A.keys.onBeforeInput);
      return function () { el.removeEventListener('beforeinput', A.keys.onBeforeInput); };
    }, []);
    /* Runs right after the DOM update and before paint, so the caret goes straight to its line. */
    useLayoutEffect(function () {
      var f = S.focus;
      if (!f) return;
      S.focus = null;
      var el = f.id === 'title' ? titleRef.current : A.dom.byId(f.id);
      if (el) A.dom.focus(el, f.pos);
      if (f.then) f.then();
    });
    /* Keeps the caret line's hint in step after every render. */
    useLayoutEffect(function () { if (A.updateCurLine) A.updateCurLine(); });

    function onDel() {
      if (!armed) { setArmed(true); clearTimeout(timer.current); timer.current = setTimeout(function () { setArmed(false); }, 3000); return; }
      setArmed(false);
      A.act.deletePage(p.id);
    }
    function onTitleInput() {
      var el = titleRef.current;
      if (!el) return;
      p.title = el.textContent;
      if (!p.title) el.textContent = '';
      A.history.typing = 'title';
      A.act.touch(p);
      A.history.typing = null;
    }
    function onTitleKey(e) {
      if (e.key === 'Enter') { e.preventDefault(); A.act.focus(p.blocks[0].id, 'start'); }
    }
    function hasFiles(dt) { return !!dt && Array.prototype.indexOf.call(dt.types || [], 'Files') !== -1; }
    function onDrop(e) {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      var f = A.dom.imageFrom(e.dataTransfer.files);
      if (!f) { A.setStatus('Only image files can be dropped here.', true); return; }
      insertDropped(f);
    }
    var meta = p.blocks.length + ' block' + (p.blocks.length === 1 ? '' : 's') + ' · Edited ' + new Date(p.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

    return h`<main onDragOver=${function (e) { if (hasFiles(e.dataTransfer)) e.preventDefault(); }} onDrop=${onDrop}>
      <div class='bar'>
        <button class='btn icon toggle' aria-label='Show pages' onClick=${function () { S.sideOpen = !S.sideOpen; A.emit(); }}>
          <svg viewBox='0 0 24 24'><path d='M4 6h16M4 12h16M4 18h16'/></svg>
        </button>
        <span class='meta'>${meta}</span>
        <button class=${'btn danger' + (armed ? ' armed' : '')} onClick=${onDel}>${armed ? 'Confirm delete' : 'Delete'}</button>
      </div>
      <div class='page'>
        <div key=${titleKey} ref=${titleRef} id='title' class='title' contenteditable='true' role='textbox' aria-label='Page title' data-ph='Untitled'
          onInput=${onTitleInput} onKeyDown=${onTitleKey}></div>
        <div id='blocks' ref=${hostRef} contenteditable='true' spellcheck='true' role='textbox' aria-multiline='true' aria-label='Page content'
          onKeyDown=${A.keys.onKeyDown} onInput=${A.keys.onInput} onContextMenu=${onContext}>
          ${p.blocks.map(function (b, i) {
            var C = viewFor(b.type);
            return h`<${C} key=${b.id + ':' + (A.isObj(b.type) ? b.type : 'text')} page=${p} b=${b} index=${i} />`;
          })}
        </div>
        <${A.Marks} page=${p} />
        <${A.Gutter} page=${p} />
      </div>
    </main>`;
  };
})();
