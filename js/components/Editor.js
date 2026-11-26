window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useState = U.useState, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect, useRef = U.useRef;
  function insertDropped(file) { var p = A.act.active(), last = p.blocks[p.blocks.length - 1].id; A.api.uploadImage(file).then(function (id) { var nb = A.act.insertImage(p, last, id); A.act.focus(nb.id); }).catch(function (e) { A.setStatus('Could not add image: ' + e.message, true); }); }
  A.pasteImage = function (file) { var p = A.act.active(), after = A.dom.anchorId(); A.api.uploadImage(file).then(function (id) { var nb = A.act.insertImage(p, after, id); A.act.focus(nb.id); }).catch(function (e) { A.setStatus('Could not add image: ' + e.message, true); }); };
  function onContext(e) { var t = e.target, el = t && t.nodeType === 1 && t.closest ? t.closest('.block') : null; if (!el) return; e.preventDefault(); A.menu.openCtx(el.getAttribute('data-id'), e.clientX, e.clientY); }
  function viewFor(type) { if (type === 'img') return A.ImageBlock; if (type === 'hr') return A.Divider; if (type === 'table') return A.TableBlock; return A.Block; }
  A.Editor = function Editor() {
    var p = A.act.active(); A.history.ensure(p);
    var visible = A.tree.visible(p);
    var as = useState(false), armed = as[0], setArmed = as[1], timer = useRef(null), titleRef = useRef(null), hostRef = useRef(null), titleKey = p.id + ':' + (p.rev || 0);
    useLayoutEffect(function () { if (titleRef.current) titleRef.current.textContent = p.title; }, [titleKey]);
    useEffect(function () { setArmed(false); clearTimeout(timer.current); return function () { clearTimeout(timer.current); }; }, [p.id]);
    useEffect(function () { var el = hostRef.current; if (!el) return; el.addEventListener('beforeinput', A.keys.onBeforeInput); return function () { el.removeEventListener('beforeinput', A.keys.onBeforeInput); }; }, []);
    useLayoutEffect(function () { var f = S.focus; if (!f) return; S.focus = null; var el = f.id === 'title' ? titleRef.current : A.dom.byId(f.id); if (el) A.dom.focus(el, f.pos); if (f.then) f.then(); });
    useLayoutEffect(function () { if (A.updateCurLine) A.updateCurLine(); A.placeNestedMarks(); });
    useEffect(function () {
      var host = hostRef.current, ro = host && window.ResizeObserver ? new ResizeObserver(A.placeNestedMarks) : null;
      if (ro) ro.observe(host); window.addEventListener('resize', A.placeNestedMarks);
      return function () { if (ro) ro.disconnect(); window.removeEventListener('resize', A.placeNestedMarks); };
    }, []);
    function onDel() { if (!armed) { setArmed(true); clearTimeout(timer.current); timer.current = setTimeout(function () { setArmed(false); }, 3000); return; } setArmed(false); A.act.deletePage(p.id); }
    function onTitleInput() { var el = titleRef.current; if (!el) return; p.title = el.textContent; if (!p.title) el.textContent = ''; A.history.typing = 'title'; A.act.touch(p); A.history.typing = null; }
    function onTitleKey(e) { if (e.key === 'Enter') { e.preventDefault(); A.act.focus(p.blocks[0].id, 'start'); } }
    function hasFiles(dt) { return !!dt && Array.prototype.indexOf.call(dt.types || [], 'Files') !== -1; }
    function onDrop(e) { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); var f = A.dom.imageFrom(e.dataTransfer.files); if (!f) { A.setStatus('Only image files can be dropped here.', true); return; } insertDropped(f); }
    var meta = p.blocks.length + ' block' + (p.blocks.length === 1 ? '' : 's') + ' · Edited ' + new Date(p.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    return h`<main onDragOver=${function (e) { if (hasFiles(e.dataTransfer)) e.preventDefault(); }} onDrop=${onDrop}>
      <div class='bar'>
        <button class='btn icon toggle' aria-label='Show pages' onClick=${function () { S.sideOpen = !S.sideOpen; A.emit(); }}><svg viewBox='0 0 24 24'><path d='M4 6h16M4 12h16M4 18h16'/></svg></button>
        <span class='meta'>${meta}</span><${A.TrackedTotal} />
        ${A.PageConfig ? h`<${A.PageConfig} key=${p.id} page=${p}/>` : null}
        <button type='button' class=${'btn page-delete' + (armed ? ' armed' : ' icon')} title=${armed ? 'Click again to delete page' : 'Delete page'} aria-label=${armed ? 'Confirm delete page' : 'Delete page'} onClick=${onDel} onKeyDown=${function (e) { if (e.key === 'Escape' && armed) { setArmed(false); clearTimeout(timer.current); } }} onBlur=${function () { if (armed) { setArmed(false); clearTimeout(timer.current); } }}>${armed ? 'Confirm delete' : h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'/></svg>`}</button>
      </div>
      <div class='page'>
        ${A.PageIcon ? h`<${A.PageIcon} page=${p} />` : null}
        <div key=${titleKey} ref=${titleRef} id='title' class='title' contenteditable='true' role='textbox' aria-label='Page title' data-ph='Untitled' onInput=${onTitleInput} onKeyDown=${onTitleKey}></div>
        <div id='blocks' ref=${hostRef} contenteditable='true' spellcheck='true' role='textbox' aria-multiline='true' aria-label='Page content' onKeyDown=${A.keys.onKeyDown} onInput=${A.keys.onInput} onContextMenu=${onContext}>
          ${visible.map(function (b) { var C = viewFor(b.type); return h`<${C} key=${b.id + ':' + (A.isObj(b.type) ? b.type : 'text')} page=${p} b=${b} index=${p.blocks.indexOf(b)} />`; })}
        </div>
        <${A.Marks} page=${p} />
        <${A.Gutter} page=${p} />
        ${visible.filter(function (b) { return b.type === 'todo'; }).map(function (b) { return h`<${A.TodoChildren} key=${b.id} page=${p} b=${b} />`; })}
      </div>
    </main>`;
  };
})();