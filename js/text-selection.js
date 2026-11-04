window.App = window.App || {};
(function () {
  var A = App, fill = A.dom.fill, tidy = A.dom.tidy;

  function boundary(row, node, offset) {
    if (!node || !row.contains(node)) return null;
    var range = document.createRange();
    range.selectNodeContents(row);
    range.setEnd(node, offset);
    return range.toString().length;
  }

  function locate(row, offset) {
    var walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    var node, last = null;
    while ((node = walker.nextNode())) {
      if (offset <= node.length) return {node:node, offset:offset};
      offset -= node.length;
      last = node;
    }
    return last ? {node:last, offset:last.length} : {node:row, offset:0};
  }

  /* An inline text container lets WebKit paint characters independently of
     the full-width editable block and its paragraph separators. */
  function wrap(row) {
    if (!row || !row.classList.contains('block')) return;
    var nodes = Array.prototype.slice.call(row.childNodes);
    var textNodes = nodes.filter(function (node) { return node.nodeName !== 'BR'; });
    if (!textNodes.length) return;
    if (textNodes.length === 1 && textNodes[0].nodeType === 1 && textNodes[0].classList.contains('selection-text')) return;
    var selection = window.getSelection();
    var anchor = selection ? boundary(row, selection.anchorNode, selection.anchorOffset) : null;
    var focus = selection ? boundary(row, selection.focusNode, selection.focusOffset) : null;
    var outsideAnchor = selection && selection.anchorNode;
    var outsideFocus = selection && selection.focusNode;
    var anchorOffset = selection && selection.anchorOffset;
    var focusOffset = selection && selection.focusOffset;
    var span = document.createElement('span');
    span.className = 'selection-text';
    row.insertBefore(span, textNodes[0]);
    textNodes.forEach(function (node) {
      if (node.nodeType === 1 && node.classList.contains('selection-text')) {
        while (node.firstChild) span.appendChild(node.firstChild);
        node.remove();
      } else span.appendChild(node);
    });
    if (selection && (anchor !== null || focus !== null)) {
      var a = anchor !== null ? locate(row, anchor) : {node:outsideAnchor, offset:anchorOffset};
      var z = focus !== null ? locate(row, focus) : {node:outsideFocus, offset:focusOffset};
      if (a.node && z.node && a.node.isConnected && z.node.isConnected) {
        selection.setBaseAndExtent(a.node, a.offset, z.node, z.offset);
      }
    }
  }

  A.dom.fill = function (row, text) {
    fill(row, text);
    wrap(row);
  };
  A.dom.tidy = function (row, text) {
    var changed = tidy(row, text);
    wrap(row);
    return changed;
  };
})();
