window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.SlashMenu;
  A.SlashMenu = function SlashMenuWithPriority() {
    var node = Original(), menu = A.store.menu, page = A.act.active();
    var b = menu && menu.ctx && page && page.blocks.find(function (item) { return item.id === menu.id; });
    if (!node || !b || b.type !== 'todo') return node;
    var assigned = A.priorities.number(b);
    var button = U.html`<button key='next-priority' type='button' role='menuitem' disabled=${!!assigned || !!b.checked} title=${assigned ? 'This task already has priority ' + assigned : b.checked ? 'Reopen this task to assign a priority' : 'Add this task to the end of this page’s priority queue'} onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () {
      try {
        A.store.menu = null;
        var priority = A.priorities.next(page, b);
        A.setStatus('Priority ' + priority + ' assigned.');
      } catch (error) { A.setStatus('Could not assign priority: ' + error.message, true); }
    }}>Next priority${assigned ? ' · ' + assigned : ''}</button>`;
    var children = Array.isArray(node.props.children) ? node.props.children.slice() : [node.props.children];
    children.unshift(button);
    node.props.children = children;
    return node;
  };
})();
