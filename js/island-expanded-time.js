window.App = window.App || {};
(function () {
  /* The compact Island keeps its configured alternation. The expanded page
     always presents elapsed time and the limit balance together. */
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
})();
