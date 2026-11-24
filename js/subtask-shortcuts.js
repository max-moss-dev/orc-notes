window.App = window.App || {};
(function () {
  var A = App, S = A.store, original = A.keys.onKeyDown;
  function isList(block) { return block && (block.type === 'bul' || block.type === 'num'); }
  function previousSibling(page, block) {
    var parent = block.parentId || '';
    for (var i = page.blocks.indexOf(block) - 1; i >= 0; i--) {
      var candidate = page.blocks[i];
      if (candidate.id === parent) return null;
      if ((candidate.parentId || '') === parent) return candidate;
    }
    return null;
  }
  A.keys.onKeyDown = function (event) {
    if (event.target !== event.currentTarget || event.key !== 'Tab' || event.isComposing ||
        event.metaKey || event.ctrlKey || event.altKey || S.menu) return original(event);
    var span = A.sel.span(), page = A.act.active();
    if (!span || !span.collapsed || !page) return original(event);
    var block = page.blocks.find(function (item) { return item.id === span.a.id; });
    var todo = block && block.type === 'todo';
    if (!todo && !isList(block)) return original(event);
    var parent = !event.shiftKey && previousSibling(page, block);
    var canIndent = parent && (todo ? parent.type === 'todo' : isList(parent));
    if (!todo && (event.shiftKey ? !block.parentId : !canIndent)) return original(event);
    event.preventDefault();
    var offset = span.a.off;
    if (event.shiftKey) {
      if (A.exitNestedBlock(page, block, offset)) A.setStatus(todo ? 'Subtask moved out one level. Cmd+Z undoes.' : 'List item moved out one level. Cmd+Z undoes.');
      else A.setStatus('This to-do is already at the top level.');
      return;
    }
    if (!canIndent) { A.setStatus('Place a to-do before this one, then press Tab to make a subtask.'); return; }
    block.parentId = parent.id;
    parent.collapsed = false;
    S.focus = {id:block.id, pos:offset};
    A.act.touch(page);
    A.setStatus(todo ? 'To-do nested as a subtask. Shift+Tab moves it out.' : 'List item nested. Shift+Tab moves it out.');
  };
})();
