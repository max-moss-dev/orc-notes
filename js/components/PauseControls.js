window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.TodoTimer, OriginalMarks = A.Marks;
  function visit(node, block) {
    if (Array.isArray(node)) { node.forEach(function (child) { visit(child, block); }); return; }
    if (!node || !node.props) return;
    if (String(node.props.class || '').split(/\s+/).indexOf('timer-pop') >= 0 && node.props['aria-label'] === 'Timer and work intervals') {
      node.props.children = [node.props.children, U.h(A.PauseHistory, {key:'pause-history', b:block})];
      return;
    }
    visit(node.props.children, block);
  }
  A.PauseControls = function PauseControls(props) {
    var page = props.page, block = props.b, paused = !!block.pausedAt;
    function act(action) {
      try {
        A.taskPauses[action](page, block);
        A.flush();
        A.setStatus(action === 'pause' ? 'Task paused. Pause time is logged separately.' : action === 'resume' ? 'Task resumed.' : 'Timer stopped.');
      } catch (error) { A.setStatus(error.message || String(error), true); }
    }
    if (!block.startedAt && !paused) return null;
    return U.html`<div class='task-pause-controls'>
      <button type='button' class='task-pause-button' aria-label=${paused ? 'Resume task' : 'Pause task'} onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () { act(paused ? 'resume' : 'pause'); }}>
        <svg viewBox='0 0 16 16' aria-hidden='true'>${paused ? U.html`<path d='M4 2l9 6-9 6z'/>` : U.html`<rect x='3' y='2' width='3' height='12' rx='1'/><rect x='10' y='2' width='3' height='12' rx='1'/>`}</svg><span>${paused ? 'Resume' : 'Pause'}</span>
      </button>
      ${paused ? U.html`<button type='button' class='task-pause-button paused-stop' aria-label='Stop paused task' onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () { act('stop'); }}><svg viewBox='0 0 16 16' aria-hidden='true'><rect x='2' y='2' width='12' height='12' rx='3'/></svg></button>` : null}
    </div>`;
  };
  A.TodoTimer = function TimerWithPauses(props) {
    var node = Original(props);
    if (props.b.pausedAt) node.props.class = (node.props.class || '') + ' paused';
    visit(node, props.b);
    node.props.children = [U.h(A.PauseControls, {key:'pause-controls', page:props.page, b:props.b}), node.props.children];
    return node;
  };
  A.Marks = function MarksWithPausedTasks(props) {
    U.useLayoutEffect(function () {
      A.tree.visible(props.page).forEach(function (block) {
        var row = A.dom.byId(block.id);
        if (!row) return;
        row.classList.toggle('task-paused', block.type === 'todo' && !!block.pausedAt);
      });
    });
    return U.h(OriginalMarks, props);
  };
})();
