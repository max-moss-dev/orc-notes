window.App = window.App || {};
(function () {
  var A = App;
  /* Keys for a selected object block (divider, table): Backspace or Delete removes it, Enter adds a text line below (or runs onEnter), arrows move to the next block. */
  A.objKey = function (e, page, b, onEnter) {
    if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
    var i = page.blocks.indexOf(b);
    if (i < 0) return;
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      A.act.remove(page, i);
      A.setStatus('Block deleted. Cmd+Z brings it back.');
      A.act.focus(page.blocks[Math.max(0, i - 1)].id, 'end');
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (onEnter) { onEnter(); return; }
      var nb = A.act.insert(page, i + 1, A.blk('p', ''));
      A.act.focus(nb.id, 'start');
      return;
    }
    if (e.key === 'ArrowDown' && page.blocks[i + 1]) { e.preventDefault(); A.act.focus(page.blocks[i + 1].id, 'start'); }
    if (e.key === 'ArrowUp' && page.blocks[i - 1]) { e.preventDefault(); A.act.focus(page.blocks[i - 1].id, 'end'); }
  };
})();
