window.App = window.App || {};
(function () {
  var A = App, outside = false, selecting = false;
  function element(node) { return node && (node.nodeType === 1 ? node : node.parentElement); }
  function rowOf(node, host) {
    var el = element(node), row = el && el.closest ? el.closest('#blocks > [data-id]') : null;
    return row && host.contains(row) ? row : null;
  }
  document.addEventListener('mousedown', function (event) {
    if (event.button !== 0) return;
    var host = document.getElementById('blocks');
    outside = !host || !rowOf(event.target, host);
  }, true);
  document.addEventListener('focusin', function (event) {
    var host = document.getElementById('blocks');
    if (!host || !host.contains(event.target)) outside = true;
    else if (event.target !== host) outside = false;
  }, true);
  /* Programmatic caret placement and keyboard navigation establish row focus. */
  var focus = A.dom.focus;
  A.dom.focus = function (el, pos) {
    var host = document.getElementById('blocks');
    outside = !host || !rowOf(el, host);
    return focus(el, pos);
  };
  document.addEventListener('keydown', function (event) {
    if (!A.store.loaded || event.isComposing) return;
    var host = document.getElementById('blocks'), target = element(event.target);
    if (!host || !target) return;
    var isSelectAll = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && String(event.key || '').toLowerCase() === 'a';
    if (!isSelectAll) {
      if (host.contains(target) && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter'].indexOf(event.key) !== -1) outside = false;
      return;
    }
    /* Search, title, URL and table fields retain their native Select All. */
    if (target.closest('input,textarea,select,#title,[role="dialog"],.menu,.child-menu')) return;
    var selection = window.getSelection();
    if (!selection) return;
    var active = document.activeElement;
    var editing = active && (active === host || host.contains(active));
    var start = rowOf(selection.anchorNode, host), end = rowOf(selection.focusNode, host);
    var row = !outside && editing && start && start === end ? start : null;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      var range = document.createRange();
      if (row && row.classList.contains('block')) {
        var walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), first = null, last = null, node;
        while ((node = walker.nextNode())) { if (!first) first = node; last = node; }
        if (first) { range.setStart(first, 0); range.setEnd(last, last.length); }
        else { range.selectNodeContents(row); range.collapse(true); }
      } else if (row) {
        range.selectNodeContents(row);
      } else {
        range.selectNodeContents(host);
        outside = true;
      }
      selecting = true;
      if (!editing) host.focus({preventScroll:true});
      selection.removeAllRanges();
      selection.addRange(range);
      if (A.updateCurLine) A.updateCurLine();
      if (A.updateImageSel) A.updateImageSel();
    } catch (error) {
      A.setStatus('Could not select content: ' + error.message, true);
    } finally { selecting = false; }
  }, true);
})();
