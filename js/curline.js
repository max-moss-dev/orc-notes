window.App = window.App || {};
(function () {
  var A = App;
  /* Marks the text line that holds the caret with data-cur, so only that empty line shows its hint. A data attribute is never reset by Preact. */
  function update() {
    var hs = document.getElementById('blocks');
    if (!hs) return;
    var s = getSelection(), cur = null;
    if (s.rangeCount && s.isCollapsed && s.anchorNode && hs.contains(s.anchorNode)) {
      try { cur = A.sel.blockEl(); } catch (e) { cur = null; }
    }
    var all = hs.querySelectorAll('.block[data-cur]');
    for (var i = 0; i < all.length; i++) if (all[i] !== cur) all[i].removeAttribute('data-cur');
    if (cur && !cur.hasAttribute('data-cur')) cur.setAttribute('data-cur', '');
  }
  document.addEventListener('selectionchange', update);
  A.updateCurLine = update;
})();
