window.App = window.App || {};
(function () {
  var A = App;
  function number(b) {
    if (!b || b.priority == null || b.priority === '') return null;
    var n = Number(b.priority);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  }
  function queue(page) {
    return page.blocks.map(function (b, i) { return {b:b, i:i}; }).filter(function (x) {
      return x.b.type === 'todo' && !x.b.checked && number(x.b) !== null;
    }).sort(function (a, b) { return number(a.b) - number(b.b) || a.i - b.i; }).map(function (x) { return x.b; });
  }
  function normalize(page) {
    var changed = false;
    page.blocks.forEach(function (b) {
      if ((b.type !== 'todo' || b.checked || number(b) === null) && Object.prototype.hasOwnProperty.call(b, 'priority')) {
        delete b.priority; changed = true;
      }
    });
    var ordered = queue(page), start = ordered.length && number(ordered[0]) === 0 ? 0 : 1;
    ordered.forEach(function (b, i) {
      if (b.priority !== i + start) { b.priority = i + start; changed = true; }
    });
    return changed;
  }
  function validate(b) {
    if (!b || b.type !== 'todo') throw new Error('Choose a to-do row.');
    if (b.checked) throw new Error('Reopen this to-do before assigning a priority.');
  }
  function next(page, b) {
    validate(b); normalize(page);
    if (number(b) === null) {
      b.priority = queue(page).reduce(function (last, item) { return Math.max(last, number(item)); }, 0) + 1;
      A.act.touch(page);
    }
    return b.priority;
  }
  function zero(page, b) {
    validate(b); normalize(page);
    if (number(b) === 0) return 0;
    var ordered = queue(page).filter(function (item) { return item !== b; });
    b.priority = 0;
    ordered.forEach(function (item, i) { item.priority = i + 1; });
    A.act.touch(page);
    return 0;
  }
  function states(page) {
    var ordered = queue(page), out = {};
    var running = page.blocks.find(function (b) { return b.type === 'todo' && !!b.startedAt; });
    var current = running && !running.checked ? number(running) : null;
    var nextTask = ordered.find(function (b) {
      return b !== running && (current === null || number(b) > current);
    });
    ordered.forEach(function (b) {
      out[b.id] = b === running ? 'running' : current !== null && number(b) < current ? 'waiting' : b === nextTask ? 'next' : '';
    });
    return out;
  }
  A.priorities = {number:number, normalize:normalize, next:next, zero:zero, states:states};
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
