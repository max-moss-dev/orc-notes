window.App = window.App || {};
(function () {
  var A = App, register = A.registerTools;
  function find(args) {
    var page = args.pageId ? A.act.find(args.pageId) : A.act.active();
    var block = page && page.blocks.find(function (item) { return item.id === args.blockId; });
    if (!block || block.type !== 'todo') throw new Error('To-do task not found.');
    return {page:page, block:block};
  }
  function view(block) {
    return {blockId:block.id, state:block.startedAt ? 'running' : block.pausedAt ? 'paused' : 'stopped', workMs:A.timer.totalMs(block), pauseMs:A.taskPauses.total(block), pauses:A.taskPauses.entries(block).slice(-20).map(function (pause) { return {start:pause.start,end:pause.end || null,durationMs:A.taskPauses.duration(pause)}; })};
  }
  A.registerTools = function () {
    register();
    if (!window.orc || !window.orc.tools || !window.orc.tools.register) return;
    [['getTaskTimer',null],['pauseTask','pause'],['resumeTask','resume'],['stopTaskTimer','stop']].forEach(function (entry) {
      window.orc.tools.register(entry[0], function (args) {
        try {
          var item = find(args || {});
          if (entry[1]) { A.taskPauses[entry[1]](item.page,item.block); A.flush(); }
          return view(item.block);
        } catch (error) { return {error:error.message || String(error)}; }
      });
    });
  };
})();
