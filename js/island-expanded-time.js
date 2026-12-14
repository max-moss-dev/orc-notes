window.App = window.App || {};
(function () {
  App.expandedIslandTime = function (data) {
    if (!data) return {value:'',caption:'',limit:''};
    var value = String(data.elapsed || '').replace(/^Total time:\s*/, '');
    var balance = String(data.remaining || '');
    var overtime = /\s+over$/.test(balance);
    return {
      value:value,
      caption:'Total time',
      limit:Number(data.limit) > 0 ? (overtime ? 'Overtime: ' : 'Time left: ') + balance.replace(/\s+(?:left|over)$/, '') : ''
    };
  };

  var editLimit = document.getElementById('edit-limit');
  var taskForm = document.getElementById('task-switch-form');
  var cancelTask = document.getElementById('cancel-task');
  App.prepareIslandLimit = function () {
    if (!taskForm || taskForm.hidden) return true;
    if (!cancelTask || cancelTask.disabled) return false;
    taskForm.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
    return taskForm.hidden;
  };

  // Productive and Notes share this button. Prepare before either click handler runs.
  if (editLimit) editLimit.addEventListener('click', function (event) {
    if (editLimit.disabled || App.prepareIslandLimit()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
})();
