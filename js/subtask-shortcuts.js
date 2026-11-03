window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var original = A.keys.onKeyDown;

  function previousSibling(page, block) {
    var parent = block.parentId || '';
    for (var i = page.blocks.indexOf(block) - 1; i >= 0; i--) {
      var candidate = page.blocks[i];
      if (candidate.id === parent) return null;
      if ((candidate.parentId || '') === parent) return candidate;
    }
    return null;
  }

  function indent(page, block) {
    var parent = previousSibling(page, block);
    if (!parent || parent.type !== 'todo') {
      A.setStatus('Place a to-do before this one, then press Tab to make a subtask.');
      return false;
    }
    block.parentId = parent.id;
    parent.collapsed = false;
    return true;
  }

  function outdent(page, block) {
    var parent = page.blocks.find(function (item) { return item.id === block.parentId; });
    if (!parent) {
      A.setStatus('This to-do is already at the top level.');
      return false;
    }
    var children = A.tree.descendants(page, block.id);
    var group = [block].concat(children);
    var members = new Set(group);
    page.blocks = page.blocks.filter(function (item) { return !members.has(item); });
    var at = A.tree.end(page, parent.id);
    if (parent.parentId) block.parentId = parent.parentId;
    else delete block.parentId;
    page.blocks.splice.apply(page.blocks, [at, 0].concat(group));
    return true;
  }

  /* Keep native Tab navigation outside a collapsed caret in a to-do. */
  A.keys.onKeyDown = function (event) {
    if (event.target !== event.currentTarget || event.key !== 'Tab' ||
        event.isComposing || event.metaKey || event.ctrlKey || event.altKey || S.menu) {
      return original(event);
    }
    var span = A.sel.span();
    var page = A.act.active();
    if (!span || !span.collapsed || !page) return original(event);
    var block = page.blocks.find(function (item) { return item.id === span.a.id; });
    if (!block || block.type !== 'todo') return original(event);
    event.preventDefault();
    var row = A.dom.byId(block.id);
    var offset = row ? A.dom.caretOffset(row) : span.a.off;
    var changed = event.shiftKey ? outdent(page, block) : indent(page, block);
    if (!changed) return;
    S.focus = { id: block.id, pos: offset };
    A.act.touch(page);
    A.setStatus(event.shiftKey ? 'Subtask moved out one level. Cmd+Z undoes.' : 'To-do nested as a subtask. Shift+Tab moves it out.');
  };
})();
