// When a to-do starts (or resumes), its row flies from where it is on the page into the notch and turns into its
// island status. Orc draws the flight in screen space, so it works wherever the Notes window is.
window.App = window.App || {};
(function () {
  var A = App;
  var island = window.orc && window.orc.island;
  if (!island || typeof island.fly !== 'function' || !A.timer) return;
  var toggle = A.timer.toggle;
  function rowRect(id) {
    var el = A.dom && A.dom.byId(id);
    if (!el) return null;
    var row = el.closest('#blocks > [data-id]') || el;
    var r = row.getBoundingClientRect();
    // A to-do with nested children: only its own line flies.
    var height = Math.min(r.height, 64);
    var top = Math.max(0, r.top), bottom = Math.min(window.innerHeight, r.top + height);
    if (bottom - top < 8 || r.width < 8) return null;
    return { x: Math.max(0, r.left), y: top, width: Math.min(window.innerWidth, r.right) - Math.max(0, r.left), height: bottom - top };
  }
  function fly(block) {
    if (document.hidden) return;
    var rect = rowRect(block.id);
    // Sent before the timer starts: Orc holds the status that follows until the row lands in the notch.
    if (rect) Promise.resolve(island.fly(rect)).catch(function () {});
  }
  A.timer.toggle = function (page, block) {
    var starts = !!(block && !block.startedAt && block.type === 'todo');
    if (starts) fly(block);
    return toggle.apply(this, arguments);
  };
})();
