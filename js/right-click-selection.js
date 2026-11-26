window.App = window.App || {};
(function () {
  var saved = null;

  function rowOf(event) {
    var target = event.target;
    if (target && target.nodeType === 3) target = target.parentElement;
    return target && target.closest ? target.closest('#blocks > .block') : null;
  }

  /* WebKit can select a word or trailing row space before contextmenu fires.
     Keep the user's existing selection when opening a block menu. */
  document.addEventListener('mousedown', function (event) {
    saved = null;
    if (event.button !== 2 && !(event.button === 0 && event.ctrlKey)) return;
    var row = rowOf(event);
    if (!row) return;
    var selection = window.getSelection(), ranges = [];
    if (selection) {
      for (var i = 0; i < selection.rangeCount; i++) {
        ranges.push(selection.getRangeAt(i).cloneRange());
      }
    }
    saved = { row: row, ranges: ranges };
    event.preventDefault();
  }, true);

  document.addEventListener('contextmenu', function (event) {
    var row = rowOf(event), snapshot = saved;
    saved = null;
    if (!row) return;
    event.preventDefault();
    if (!snapshot || snapshot.row !== row) return;
    var selection = window.getSelection();
    if (!selection) return;
    var valid = snapshot.ranges.every(function (range) {
      return range.startContainer.isConnected && range.endContainer.isConnected;
    });
    if (!valid) return;
    selection.removeAllRanges();
    snapshot.ranges.forEach(function (range) { selection.addRange(range); });
    if (App.updateCurLine) App.updateCurLine();
    if (App.updateImageSel) App.updateImageSel();
  }, true);
})();
