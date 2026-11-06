window.App = window.App || {};
(function () {
  var A = App;
  function group(sessions) {
    var days = Object.create(null);
    sessions.forEach(function (session, index) {
      var start = Number(session.start), end = Number(session.end);
      if (!isFinite(start) || !isFinite(end) || end < start) return;
      var cursor = start, effectiveEnd = Math.max(start + 1, end);
      var extra = Math.max(0, 1000 - (effectiveEnd - start));
      while (cursor < effectiveEnd) {
        var midnight = new Date(cursor);
        midnight.setHours(0, 0, 0, 0);
        midnight.setDate(midnight.getDate() + 1);
        var boundary = midnight.getTime();
        if (!isFinite(boundary) || boundary <= cursor) boundary = effectiveEnd;
        var stop = Math.min(effectiveEnd, boundary);
        var key = A.intervalDates.dateValue(cursor);
        if (!days[key]) days[key] = {key:key, timestamp:cursor, total:0, items:[]};
        var duration = stop - cursor + (stop === effectiveEnd ? extra : 0);
        days[key].total += duration;
        days[key].items.push({index:index,start:cursor,end:stop,duration:duration,split:cursor !== start || stop !== effectiveEnd});
        cursor = stop;
      }
    });
    return Object.keys(days).sort().reverse().map(function (key) {
      var day = days[key];
      day.items.sort(function (a, b) { return b.start - a.start || b.index - a.index; });
      return day;
    });
  }
  function label(day) {
    var today = A.intervalDates.dateValue(Date.now());
    var date = new Date(day.timestamp).toLocaleDateString([], {year:'numeric',month:'short',day:'numeric'});
    return (day.key === today ? 'Today · ' : '') + date;
  }
  A.intervalDays = {group:group,label:label};
})();
