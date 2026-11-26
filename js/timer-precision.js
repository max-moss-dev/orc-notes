window.App = window.App || {};
(function () {
  var A = App, Original = A.TodoTimer;
  function visit(node, block) {
    if (Array.isArray(node)) { node.forEach(function (child) { visit(child, block); }); return; }
    if (!node || !node.props) return;
    if (node.type === 'button' && /(?:^|\s)todo-time(?:\s|$)/.test(node.props.class || '')) {
      var span = node.props.children;
      if (span && span.type === 'span') span.props.children = A.timer.format(A.timer.totalMs(block, Date.now()), true);
      return;
    }
    visit(node.props.children, block);
  }
  A.TodoTimer = function TimerWithVisibility(props) {
    var node = Original(props);
    node.props.class = (node.props.class || 'todo-bar') + (props.b.startedAt ? ' running' : '');
    visit(node, props.b);
    return node;
  };
})();
