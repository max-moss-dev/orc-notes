window.App = window.App || {};
(function () {
  var A = App;
  function exit(page, block, offset) {
    var parent = page.blocks.find(function (item) { return item.id === block.parentId; });
    if (!parent) return false;
    var group = [block].concat(A.tree.descendants(page, block.id));
    var members = new Set(group);
    page.blocks = page.blocks.filter(function (item) { return !members.has(item); });
    var at = A.tree.end(page, parent.id);
    if (parent.parentId) block.parentId = parent.parentId;
    else delete block.parentId;
    page.blocks.splice.apply(page.blocks, [at, 0].concat(group));
    A.store.menu = null;
    A.store.menuOff = null;
    A.store.focus = { id: block.id, pos: offset };
    A.act.touch(page);
    return true;
  }
  A.exitNestedBlock = exit;
  /* Register before the nested insertion shortcut so Shift+Enter exits first. */
  document.addEventListener('keydown', function (event) {
    if (!A.store.loaded || event.isComposing || event.repeat || event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey) return;
    var host = document.getElementById('blocks'), target = event.target;
    if (!host || !target || !host.contains(target)) return;
    if (target.closest && target.closest('input,textarea,select,button,a,form')) return;
    var span = A.sel.span(), row = target.closest && target.closest('#blocks > [data-id]');
    if (span && !span.collapsed) return;
    var id = row ? row.getAttribute('data-id') : span && span.a.id;
    var page = A.act.active();
    var block = page && page.blocks.find(function (item) { return item.id === id; });
    if (!block || !block.parentId) return;
    var object = A.isObj(block.type);
    if (!event.shiftKey && (object || String(block.text || '').trim() || A.store.menu)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      var element = A.dom.byId(block.id);
      var offset = object ? undefined : element ? A.dom.caretOffset(element) : 0;
      exit(page, block, offset);
    } catch (error) { A.setStatus('Could not exit nested block: ' + error.message, true); }
  }, true);
})();
