window.App = window.App || {};
(function () {
  App.orderedIslandTasks = function (tasks, currentId, now = Date.now()) {
    const current = tasks.find(task => task.id === currentId);
    function rank(task) {
      if (task.id === currentId || task.state === 'running') return 0;
      if (task.scheduled > 0 && task.scheduled <= now) return 1;
      if (task.next && task.pageId === current?.pageId) return 2;
      if (task.next) return 3;
      if (task.priority > 0) return 4;
      if (task.scheduled > 0) return 5;
      if (task.state === 'paused') return 6;
      return 7;
    }
    return [...tasks].sort((left, right) => {
      const order = rank(left) - rank(right);
      if (order) return order;
      if (rank(left) === 1 || rank(left) === 5) return left.scheduled - right.scheduled;
      if (left.priority > 0 && right.priority > 0) return left.priority - right.priority;
      return 0;
    });
  };
})();
