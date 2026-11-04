window.App = window.App || {};
(function () {
  var A = App;
  /* The existing add menu focuses its first choice and handles Tab and Escape.
     Arrow keys and Home/End navigate the same native buttons. */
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

  /* Parent eligibility depends on block type, including empty text blocks. */
  document.addEventListener('dblclick', function (event) {
    if (!A.store.loaded || event.button !== 0) return;
    var target = event.target;
    if (!target || !target.closest || target.closest('a,button,input,textarea,select,form,.image-resize')) return;
    var row = target.closest('#blocks > [data-id]');
    var page = A.act.active();
    if (!row || !page) return;
    var block = page.blocks.find(function (item) { return item.id === row.getAttribute('data-id'); });
    if (!block || !A.tree.descendants(page, block.id).length) return;
    event.preventDefault();
    try { A.tree.toggle(page, block); }
    catch (error) { A.setStatus('Could not toggle nested blocks: ' + error.message, true); }
  });
})();
