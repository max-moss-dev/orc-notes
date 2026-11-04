window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.SlashMenu;
  A.priorities.remove = function (page, block) {
    if (!block || block.type !== 'todo') throw new Error('Choose a to-do row.');
    if (A.priorities.number(block) === null) return false;
    delete block.priority;
    A.act.touch(page);
    return true;
  };
  A.SlashMenu = function MenuWithPriorityRemoval() {
    var node = Original(), menu = A.store.menu, page = A.act.active();
    if (!node || !menu || !menu.ctx || !page) return node;
    var block = page.blocks.find(function (item) { return item.id === menu.id; });
    if (!block || block.type !== 'todo' || A.priorities.number(block) === null) return node;
    var children = [].concat(node.props.children || []);
    var button = U.html`<button key='remove-priority' type='button' role='menuitem' onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () {
      try {
        A.store.menu = null;
        A.priorities.remove(page, block);
        A.setStatus('Priority removed. Cmd+Z brings it back.');
      } catch (error) { A.setStatus('Could not remove priority: ' + error.message, true); }
    }}><span class='menu-icon-label'><svg class='menu-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M4 6h10M4 12h7M4 18h7M15 12l6 6M21 12l-6 6'/></svg><span class='menu-label-text'>Remove priority</span></span></button>`;
    var at = children.findIndex(function (child) { return child && child.key === 'next-priority'; });
    children.splice(at < 0 ? 0 : at + 1, 0, button);
    node.props.children = children;
    return node;
  };
})();