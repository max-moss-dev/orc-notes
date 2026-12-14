window.App = window.App || {};
(function () {
  var A = App;
  document.addEventListener('focusin', function (event) {
    var host = event.target;
    if (!A.store.loaded || host.id !== 'blocks') return;
    // Let WebKit finish assigning the native caret before supplying a fallback.
    requestAnimationFrame(function () {
      if (document.activeElement !== host || !host.isConnected) return;
      var selection = window.getSelection();
      if (!selection || !selection.isCollapsed) return;
      var row = A.sel.blockEl();
      if (row && selection.anchorNode && row.contains(selection.anchorNode)) return;
      row = row || host.querySelector(':scope > .block');
      if (row) A.dom.focus(row, 'start');
    });
  });
})();
