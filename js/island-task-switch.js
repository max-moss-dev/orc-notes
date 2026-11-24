window.App = window.App || {};
(function () {
  var A = App, transport = A.islandTransport;
  if (!transport) return;
  function tasks() {
    var list = [];
    A.store.pages.forEach(function (page) {
      var states = A.priorities ? A.priorities.states(page) : {};
      page.blocks.forEach(function (block) {
        if (block.type !== 'todo' || block.checked) return;
        var priority = A.priorities ? A.priorities.number(block) : null;
        list.push({id:JSON.stringify([page.id,block.id]),pageId:page.id,blockId:block.id,title:(block.text || '').trim() || 'To-do',page:page.title.trim() || 'Untitled',state:block.startedAt ? 'running' : block.pausedAt ? 'paused' : 'stopped',priority:priority === null ? 0 : priority,scheduled:Number(block.schedule?.at)||0,next:states[block.id] === 'next'});
      });
    });
    return list;
  }
  function switchTask(pageId, blockId) {
    if (!A.store.loaded) throw new Error('Notes is still loading. Try again.');
    var page = A.act.find(pageId);
    var block = page && page.blocks.find(function (item) { return item.id === blockId; });
    if (!block || block.type !== 'todo' || block.checked) throw new Error('This unfinished task is no longer available. Choose another task.');
    if (!block.startedAt) A.timer.toggle(page,block);
    A.flush();
    return {pageId:page.id,blockId:block.id,title:(block.text || '').trim() || 'To-do'};
  }
  A.islandTasks = {list:tasks,switchTask:switchTask};
  var last = '', active = true, frame = null;
  function send(force) {
    if (!active || !A.store.loaded) return Promise.resolve();
    var list = tasks(), current = A.taskPauses.current();
    var message = {source:'notes-task-picker-main',type:'tasks',tasks:list,currentId:current ? JSON.stringify([current.page.id,current.block.id]) : ''};
    var serialized = JSON.stringify(message);
    if (!force && serialized === last) return Promise.resolve();
    last = serialized;
    return transport.post(message,'island').catch(function (error) {
      last = ''; A.setStatus('Island task list: ' + (error.message || String(error)),true);
    });
  }
  function schedule() {
    if (frame !== null) return;
    frame = requestAnimationFrame(function () { frame = null; send(false); });
  }
  transport.on(function (event) {
    var data = event && event.type === 'message' && event.data;
    if (!data || data.source !== 'notes-task-picker') return;
    if (data.type === 'request-tasks') { send(true); return; }
    if (data.type !== 'switch-task') return;
    var error = '', task = null;
    try { task = switchTask(data.pageId,data.blockId); }
    catch (err) { error = err.message || String(err); }
    transport.post({source:'notes-task-picker-main',type:'switch-result',requestId:data.requestId,error:error,task:task},'island').then(function () { return send(true); }).catch(function (err) {
      A.setStatus('Island task switch: ' + (err.message || String(err)),true);
    });
  });
  A.subscribe(schedule);
  window.addEventListener('pagehide',function () { active = false; A.unsubscribe(schedule); if (frame !== null) cancelAnimationFrame(frame); frame = null; });
  window.addEventListener('pageshow',function () { if (!active) { active = true; A.subscribe(schedule); } send(true); });
})();
