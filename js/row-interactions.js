window.App = window.App || {};
(function () {
  var A = App;
  /* Navigate the existing add menu without changing its choices or focus handling. */
  document.addEventListener('keydown', function (event) {
    var target = event.target;
    var menu = target && target.closest ? target.closest('.row-add-menu') : null;
    if (!menu || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    var key = event.key;
    if (['ArrowDown','ArrowUp','Home','End'].indexOf(key) === -1) return;
    var buttons = Array.prototype.slice.call(menu.querySelectorAll('button:not(:disabled)'));
    if (!buttons.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var index = buttons.indexOf(document.activeElement);
    var next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1 : index < 0 ? 0 : (index + (key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }, true);

  function parentAt(event) {
    if (!A.store.loaded || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return null;
    var target = event.target;
    if (target && target.nodeType === 3) target = target.parentElement;
    if (!target || !target.closest || target.closest('a,button,input,textarea,select,form,.image-resize')) return null;
    var row = target.closest('#blocks > [data-id]');
    var page = A.act.active();
    if (!row || !page) return null;
    var block = page.blocks.find(function (item) { return item.id === row.getAttribute('data-id'); });
    if (!block || !A.tree.descendants(page, block.id).length) return null;
    return {page:page,block:block};
  }

  function clearSelection() {
    var selection = window.getSelection();
    if (selection && selection.rangeCount) selection.removeAllRanges();
    if (A.updateCurLine) A.updateCurLine();
    if (A.updateImageSel) A.updateImageSel();
  }

  /* Cancel the second press before WebKit selects a word or trailing row space. */
  document.addEventListener('mousedown', function (event) {
    if (event.detail < 2 || !parentAt(event)) return;
    event.preventDefault();
    clearSelection();
  }, true);

  document.addEventListener('dblclick', function (event) {
    var parent = parentAt(event);
    if (!parent) return;
    event.preventDefault();
    clearSelection();
    try {
      A.tree.toggle(parent.page, parent.block);
      clearSelection();
    } catch (error) {
      A.setStatus('Could not toggle nested blocks: ' + error.message, true);
    }
  }, true);
})();
