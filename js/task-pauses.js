window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var toggle = A.timer.toggle, stopBlock = A.timer.stopBlock, stopAll = A.timer.stopAll;
  function validate(page, block) {
    if (!page || !block || page.blocks.indexOf(block) < 0 || block.type !== 'todo') throw new Error('Choose a to-do task.');
  }
  function entries(block) { return Array.isArray(block.pauses) ? block.pauses : []; }
  function duration(pause, now) {
    return Math.max(0, (Number(pause.end) || now || Date.now()) - Number(pause.start));
  }
  function total(block, now) {
    return entries(block).reduce(function (sum, pause) { return sum + duration(pause, now); }, 0);
  }
  function close(block, now) {
    if (!block || !block.pausedAt) return false;
    var end = now || Date.now(), open = entries(block).filter(function (item) { return !item.end; });
    if (!open.length) {
      if (!Array.isArray(block.pauses)) block.pauses = [];
      block.pauses.push({start:Number(block.pausedAt), end:Math.max(Number(block.pausedAt), end)});
    } else open.forEach(function (item) { item.end = Math.max(Number(item.start), end); });
    block.pausedAt = 0;
    return true;
  }
  function dismissOthers(except) {
    S.pages.forEach(function (page) {
      var changed = false;
      page.blocks.forEach(function (block) { if (block !== except && close(block)) changed = true; });
      if (changed) A.act.touch(page);
    });
  }
  function pause(page, block) {
    validate(page, block);
    if (block.pausedAt) return false;
    if (!block.startedAt) throw new Error('Start this task before pausing it.');
    stopBlock(block);
    block.pausedAt = Date.now();
    if (!Array.isArray(block.pauses)) block.pauses = [];
    block.pauses.push({start:block.pausedAt, end:0});
    A.act.touch(page);
    return true;
  }
  function resume(page, block) {
    validate(page, block);
    if (!block.pausedAt) {
      if (block.startedAt) return false;
      throw new Error('This task is not paused.');
    }
    dismissOthers(block);
    close(block);
    toggle(page, block);
    return true;
  }
  function stop(page, block) {
    validate(page, block);
    var changed = close(block);
    if (block.startedAt) { stopBlock(block); changed = true; }
    if (changed) A.act.touch(page);
    return changed;
  }
  function current() {
    var paused = null;
    for (var i = 0; i < S.pages.length; i++) {
      var page = S.pages[i];
      for (var j = 0; j < page.blocks.length; j++) {
        var block = page.blocks[j];
        if (block.type !== 'todo' || block.checked) continue;
        if (block.startedAt) return {page:page, block:block};
        if (!paused && block.pausedAt) paused = {page:page, block:block};
      }
    }
    return paused;
  }
  A.taskPauses = {pause:pause, resume:resume, stop:stop, close:close, entries:entries, duration:duration, total:total, current:current};
  A.timer.toggle = function (page, block) {
    if (block.pausedAt) return resume(page, block);
    if (!block.startedAt) dismissOthers(block);
    return toggle(page, block);
  };
  A.timer.stopBlock = function (block) { close(block); return stopBlock(block); };
  A.timer.stopAll = function (now, exceptId) {
    var changed = false;
    S.pages.forEach(function (page) {
      page.blocks.forEach(function (block) { if (block.id !== exceptId && close(block, now)) changed = true; });
    });
    return stopAll(now, exceptId) || changed;
  };
})();
