window.App = window.App || {};
(function () {
  /* With no running task the Island page lists the unfinished tasks that can be started, next priority first. */
  var transport = App.islandTransport;
  var box = document.getElementById('idle-tasks'), list = document.getElementById('idle-list'), status = document.getElementById('idle-status');
  if (!transport || !box || !list || !status) return;
  var tasks = [], known = false, hasTask = false, hasLive = false, loaded = false, pending = '', timer = null, signature = '';
  var NS = 'http://www.w3.org/2000/svg';
  function text(el, value) { if (el.textContent !== value) el.textContent = value; }
  function el(tag, cls, value) { var node = document.createElement(tag); if (cls) node.className = cls; if (value != null) node.textContent = value; return node; }
  function playIcon() {
    var svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M7 4l14 8-14 8z'); path.setAttribute('style', 'fill:currentColor;stroke:none');
    svg.appendChild(path); return svg;
  }
  function ordered() {
    var rows = tasks.filter(function (task) { return task.state !== 'running'; }).map(function (task, index) { return {task: task, index: index}; });
    function rank(task) { return task.next ? 0 : task.priority > 0 ? 1 : 2; }
    rows.sort(function (a, b) {
      return rank(a.task) - rank(b.task) || (rank(a.task) < 2 ? a.task.priority - b.task.priority : 0) || a.index - b.index;
    });
    return rows.map(function (row) { return row.task; }).slice(0, 30);
  }
  function busy() { return !!pending; }
  function render() {
    var idle = known && !hasTask && !hasLive;
    if (box.hidden === idle) box.hidden = !idle;
    document.body.classList.toggle('idle', idle);
    if (!idle) return;
    var rows = ordered();
    var key = JSON.stringify([loaded, pending, rows.map(function (t) { return [t.id, t.title, t.page, t.state, t.priority, t.next]; })]);
    if (key === signature) return;
    signature = key;
    while (list.firstChild) list.removeChild(list.firstChild);
    if (!loaded) { text(status, 'Loading tasks…'); return; }
    if (!pending && status.dataset.kind !== 'error') text(status, rows.length ? '' : 'No unfinished tasks. Add a to-do in Notes.');
    rows.forEach(function (task, i) {
      var li = el('li'), button = el('button', 'idle-row' + (i === 0 && task.next ? ' is-next' : ''));
      button.type = 'button'; button.dataset.id = task.id; button.disabled = busy();
      var main = el('span', 'idle-main');
      main.appendChild(el('span', 'idle-title', task.title));
      main.appendChild(el('span', 'idle-sub', task.page + (task.state === 'paused' ? ' · Paused' : '')));
      button.appendChild(main);
      if (i === 0 && task.next) button.appendChild(el('span', 'idle-badge next', 'Next · ' + task.priority));
      else if (task.priority > 0) button.appendChild(el('span', 'idle-badge', '#' + task.priority));
      button.appendChild(playIcon());
      button.setAttribute('aria-label', (task.state === 'paused' ? 'Resume ' : 'Start ') + task.title + (task.priority > 0 ? ', priority ' + task.priority : ''));
      li.appendChild(button); list.appendChild(li);
    });
  }
  function fail(message) { status.dataset.kind = 'error'; text(status, message); }
  function clear() { clearTimeout(timer); timer = null; pending = ''; signature = ''; }
  list.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('.idle-row') : null;
    if (!button || pending) return;
    var task = tasks.find(function (item) { return item.id === button.dataset.id; });
    if (!task) return;
    pending = Date.now().toString(36) + Math.random().toString(36).slice(2);
    var id = pending;
    delete status.dataset.kind; signature = ''; text(status, 'Starting…'); render();
    clearTimeout(timer);
    timer = setTimeout(function () { clear(); fail('Notes did not respond. Open Notes, then try again.'); render(); }, 8000);
    transport.post({source: 'notes-task-picker', type: 'switch-task', requestId: id, pageId: task.pageId, blockId: task.blockId}, 'main').catch(function (error) {
      if (pending !== id) return;
      clear(); fail(error.message || String(error)); render();
    });
  });
  transport.on(function (event) {
    var data = event && event.type === 'message' && event.data;
    if (!data) return;
    if (data.source === 'notes-main' && data.type === 'state') {
      known = true; hasTask = !!data.task; hasLive = !!data.productive;
      if (hasTask && pending) clear();
      render(); return;
    }
    if (data.source !== 'notes-task-picker-main') return;
    if (data.type === 'tasks') {
      tasks = Array.isArray(data.tasks) ? data.tasks : []; loaded = true;
      if (!pending) delete status.dataset.kind;
      signature = ''; render(); return;
    }
    if (data.type === 'switch-result' && pending && data.requestId === pending) {
      clear();
      if (data.error) fail(data.error); else { delete status.dataset.kind; text(status, ''); }
      render();
    }
  });
  function request() { return transport.post({source: 'notes-task-picker', type: 'request-tasks'}, 'main').catch(function () {}); }
  setInterval(function () { if (!loaded && !box.hidden) request(); }, 3000);
  request(); render();
})();
