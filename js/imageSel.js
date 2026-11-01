window.App = window.App || {};
(function () {
  /* Tints every image a text selection covers (mouse drag, Shift+arrows, Cmd+A). Uses a data attribute so Preact never resets it. */
  function update() {
    var hs = document.getElementById('blocks');
    if (!hs) return;
    var s = getSelection(), r = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
    var wraps = hs.querySelectorAll('.img-wrap');
    for (var i = 0; i < wraps.length; i++) {
      var w = wraps[i], on = false;
      if (r) { try { on = r.intersectsNode(w); } catch (e) { on = false; } }
      if (on !== w.hasAttribute('data-sel')) { if (on) w.setAttribute('data-sel', ''); else w.removeAttribute('data-sel'); }
    }
  }
  document.addEventListener('selectionchange', update);
  App.updateImageSel = update;
})();
