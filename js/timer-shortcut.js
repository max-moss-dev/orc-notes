window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  document.addEventListener('keydown', function (event) {
    if (!S.loaded || event.isComposing || event.repeat || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || (event.code !== 'KeyS' && String(event.key || '').toLowerCase() !== 's')) return;
    var target = event.target, host = document.getElementById('blocks');
    if (!target || !host || !target.closest) return;
    if (target.closest('input:not([type="checkbox"]), textarea, select, .timer-pop, .shortcuts-panel')) return;
    var id = null;
    if (host.contains(target)) {
      var span = A.sel.span();
      if (!span || !span.collapsed) return;
      id = span.a.id;
    } else {
      var mark = target.closest('.marks [data-for]');
      if (mark) id = mark.getAttribute('data-for');
    }
    var page = A.act.active();
    var block = page && page.blocks.find(function (item) { return item.id === id; });
    if (!block || block.type !== 'todo') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      var stopping = !!block.startedAt;
      A.timer.toggle(page, block);
      A.setStatus(stopping ? 'Timer stopped.' : 'Timer started.');
    } catch (error) {
      A.setStatus('Could not toggle timer: ' + error.message, true);
    }
  }, true);
})();
