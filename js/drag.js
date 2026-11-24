window.App = window.App || {};
(function () {
  var A = App, S = A.store, D = A.drag = {active:false}, drag = null;
  function inGroup(page, block) { return new Set([block].concat(A.tree.descendants(page, block.id))); }
  function destination(page, block, target, after) {
    if (!target) return null;
    var tree = A.tree.index(page);
    var chain = [target].concat(A.tree.ancestors(target, tree));
    var anchor = block.parentId && chain.find(function (item) { return item.parentId === block.parentId; });
    anchor = anchor || chain[chain.length - 1];
    var group = inGroup(page, block);
    if (group.has(anchor)) return null;
    if (A.trailingRow && anchor === A.trailingRow(page)) after = false;
    var edge = after ? A.tree.end(page, anchor.id) : page.blocks.indexOf(anchor);
    var rest = page.blocks.filter(function (item) { return !group.has(item); });
    var index = page.blocks.slice(0, edge).filter(function (item) { return !group.has(item); }).length;
    rest.splice.apply(rest, [index, 0].concat(Array.from(group)));
    var parentId = anchor.parentId || '';
    if (parentId === (block.parentId || '') && rest.every(function (item, i) { return item === page.blocks[i]; })) return null;
    return {anchor:anchor, after:after, parentId:parentId, blocks:rest, group:group};
  }
  function apply(page, block, plan, focus) {
    if (!plan) return false;
    if (plan.parentId) block.parentId = plan.parentId; else delete block.parentId;
    page.blocks = plan.blocks;
    if (focus && Array.from(plan.group).some(function (item) { return item.id === focus.id; })) S.focus = focus;
    A.act.touch(page);
    return true;
  }
  function editorFocus(host) {
    var active = document.activeElement;
    if (!active || !host.contains(active)) return null;
    if (active.parentNode === host && active.hasAttribute('tabindex')) return {id:active.getAttribute('data-id')};
    if (active !== host) return null;
    var span = A.sel.span();
    return span && span.collapsed ? {id:span.a.id, pos:span.a.off} : null;
  }
  function pointerTarget(page, y) {
    var visible = A.tree.visible(page);
    for (var i = 0; i < visible.length; i++) {
      var row = A.dom.byId(visible[i].id);
      if (!row) continue;
      var rect = row.getBoundingClientRect();
      if (y < rect.bottom) return {block:visible[i], after:y >= rect.top + rect.height / 2};
    }
    return {block:visible[visible.length - 1], after:true};
  }
  function showLine(plan) {
    var line = document.querySelector('.drop-line');
    if (!line) return;
    if (!plan) { line.classList.remove('on'); return; }
    var row = A.dom.byId(plan.anchor.id);
    if (!row) { line.classList.remove('on'); return; }
    var bottom = row.offsetTop + row.offsetHeight;
    if (plan.after) A.tree.descendants(drag.page, plan.anchor.id).forEach(function (child) {
      var element = A.dom.byId(child.id);
      if (element) bottom = Math.max(bottom, element.offsetTop + element.offsetHeight);
    });
    var top = Math.round(plan.after ? bottom + 2 : row.offsetTop - 4);
    line.style.top = top + 'px';
    line.style.left = row.offsetLeft + 'px';
    line.style.width = row.offsetWidth + 'px';
    line.classList.add('on');
  }
  function onMove(event) {
    if (!drag) return;
    event.preventDefault();
    if (!D.active) {
      if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) < 4) return;
      D.active = true;
      document.body.classList.add('dragging');
      var row = A.dom.byId(drag.block.id);
      if (row) row.setAttribute('data-drag', '');
    }
    var main = drag.host.closest('main');
    if (main) {
      var bounds = main.getBoundingClientRect();
      if (event.clientY < bounds.top + 48) main.scrollTop -= 12;
      else if (event.clientY > bounds.bottom - 48) main.scrollTop += 12;
    }
    var target = pointerTarget(drag.page, event.clientY);
    showLine(destination(drag.page, drag.block, target.block, target.after));
  }
  function finish() {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('mouseup', onUp, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('blur', finish);
    document.body.classList.remove('dragging');
    var line = document.querySelector('.drop-line');
    if (line) line.classList.remove('on');
    var row = drag && A.dom.byId(drag.block.id);
    if (row) row.removeAttribute('data-drag');
    drag = null;
    D.active = false;
  }
  function onKey(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(); }
  }
  function onUp(event) {
    if (event.button !== 0 || !drag) return;
    event.preventDefault();
    var current = drag, moved = D.active;
    finish();
    if (A.act.active() !== current.page || current.page.blocks.indexOf(current.block) < 0) return;
    if (!moved) { if (current.click) current.click(); return; }
    var target = pointerTarget(current.page, event.clientY);
    var plan = destination(current.page, current.block, target.block, target.after);
    if (apply(current.page, current.block, plan, current.focus)) A.setStatus('Block moved. Cmd+Z moves it back.');
  }
  D.start = function (event, page, id, click) {
    if (event.button !== 0 || drag) return;
    var host = document.getElementById('blocks');
    var block = page.blocks.find(function (item) { return item.id === id; });
    if (!host || !block) return;
    event.preventDefault();
    drag = {page:page, block:block, host:host, click:click, focus:editorFocus(host), x:event.clientX, y:event.clientY};
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('mouseup', onUp, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', finish);
  };
  document.addEventListener('keydown', function (event) {
    if (!S.loaded || drag || event.isComposing || !event.shiftKey || event.altKey || !(event.metaKey || event.ctrlKey)) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    var host = document.getElementById('blocks');
    if (!host || !host.contains(event.target)) return;
    var focus = editorFocus(host), page = A.act.active();
    var block = focus && page.blocks.find(function (item) { return item.id === focus.id; });
    if (!block) return;
    var visible = A.tree.visible(page), index = visible.indexOf(block), step = event.key === 'ArrowDown' ? 1 : -1;
    var group = inGroup(page, block), target;
    for (var i = index + step; i >= 0 && i < visible.length; i += step) {
      if (!group.has(visible[i])) { target = visible[i]; break; }
    }
    event.preventDefault();
    apply(page, block, destination(page, block, target, step > 0), focus);
  });
})();
