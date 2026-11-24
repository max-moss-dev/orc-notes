window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  function trailing(page) {
    var block = page && page.blocks[page.blocks.length - 1];
    return block && block.type === 'p' && !block.text && !block.parentId &&
      !page.blocks.some(function (item) { return item.parentId === block.id; }) ? block : null;
  }
  function ensure(page) {
    if (trailing(page)) return false;
    page.blocks.push(A.blk('p', ''));
    return true;
  }
  A.trailingRow = trailing;
  var emit = A.emit;
  A.emit = function () {
    if (S.loaded) {
      var changed = false;
      S.pages.forEach(function (page) { if (ensure(page)) changed = true; });
      if (changed) A.save();
    }
    return emit();
  };
  var touch = A.act.touch;
  A.act.touch = function (page) {
    ensure(page);
    return touch(page);
  };
  var keyDown = A.keys.onKeyDown;
  A.keys.onKeyDown = function (event) {
    if (event.target === event.currentTarget && event.key === 'Enter' && !event.isComposing &&
        !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey && !S.menu) {
      var page = A.act.active(), tail = trailing(page), span = A.sel.span();
      var previous = tail && page.blocks[page.blocks.length - 2];
      if (span && span.collapsed && previous && span.a.id === previous.id &&
          ['p','h1','h2','h3'].indexOf(previous.type) !== -1 && !previous.parentId &&
          span.a.off === previous.text.length && !A.tree.descendants(page, previous.id).length) {
        event.preventDefault();
        A.act.focus(tail.id, 'start');
        return;
      }
    }
    return keyDown(event);
  };
  document.addEventListener('mousedown', function (event) {
    if (!S.loaded || event.button !== 0 || event.detail > 1 || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
    var target = event.target;
    if (!target || !(target.id === 'blocks' || (target.classList && target.classList.contains('page')))) return;
    var tail = trailing(A.act.active()), row = tail && A.dom.byId(tail.id);
    if (!row || event.clientY < row.getBoundingClientRect().top) return;
    event.preventDefault();
    A.dom.focus(row, 'start');
  });
})();
