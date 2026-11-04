window.App = window.App || {};
(function () {
  var A = App;
  function number(b) { var n = Number(b.priority); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  function normalize(page) {
    var changed = false;
    page.blocks.forEach(function (b) {
      if ((b.type !== 'todo' || b.checked || !number(b)) && Object.prototype.hasOwnProperty.call(b, 'priority')) { delete b.priority; changed = true; }
    });
    var ordered = page.blocks.map(function (b, i) { return {b:b, i:i}; }).filter(function (x) { return number(x.b); });
    ordered.sort(function (a, b) { return number(a.b) - number(b.b) || a.i - b.i; });
    ordered.forEach(function (x, i) { if (x.b.priority !== i + 1) { x.b.priority = i + 1; changed = true; } });
    return changed;
  }
  function next(page, b) {
    if (!b || b.type !== 'todo') throw new Error('Choose a to-do row.');
    if (b.checked) throw new Error('Reopen this to-do before assigning a priority.');
    normalize(page);
    if (!number(b)) {
      b.priority = page.blocks.reduce(function (last, item) { return Math.max(last, number(item)); }, 0) + 1;
      A.act.touch(page);
    }
    return b.priority;
  }
  A.priorities = {number:number, normalize:normalize, next:next};
  var touch = A.act.touch;
  A.act.touch = function (page) { normalize(page); return touch(page); };
  var init = A.init;
  A.init = function () {
    return init().then(function (result) {
      if (!A.store.loaded) return result;
      var changed = false;
      A.store.pages.forEach(function (page) { if (normalize(page)) changed = true; });
      if (changed) { A.save(); A.emit(); }
      return result;
    });
  };
})();
