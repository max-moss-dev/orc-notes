window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.SlashMenu;
  A.SlashMenu = function SlashMenuWithPriority() {
    var node = Original(), menu = A.store.menu, page = A.act.active();
    var b = menu && menu.ctx && page && page.blocks.find(function (item) { return item.id === menu.id; });
    if (!node || !b || b.type !== 'todo') return node;
    var value = A.priorities.number(b), assigned = value !== null;
    function assign(zero) {
      try {
        A.store.menu = null;
        var priority = zero ? A.priorities.zero(page, b) : A.priorities.next(page, b);
        A.setStatus('Priority ' + priority + ' assigned.');
      } catch (error) { A.setStatus('Could not assign priority: ' + error.message, true); }
    }
    var next = U.html`<button key='next-priority' type='button' role='menuitem' disabled=${assigned || !!b.checked} title=${assigned ? 'This task already has priority ' + value : b.checked ? 'Reopen this task to assign a priority' : 'Add this task to the end of this page’s priority queue'} onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () { assign(false); }}>Next priority${assigned ? ' · ' + value : ''}</button>`;
    var zero = U.html`<button key='zero-priority' type='button' role='menuitem' disabled=${value === 0 || !!b.checked} title='Place this task first with priority 0; keep the other queued tasks in order' onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () { assign(true); }}>Set priority 0</button>`;
    var children = Array.isArray(node.props.children) ? node.props.children.slice() : [node.props.children];
    children.unshift(next, zero);
    node.props.children = children;
    return node;
  };
})();
