window.App = window.App || {};
(function () {
  function seconds(value, fallback, min, max) {
    var n = Number(value == null ? fallback : value);
    return (isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback) * 1000;
  }
  App.islandDisplay = function (data) {
    if (!data.limit) return {text:data.elapsed,kind:'total'};
    var mode = data.mode || 'alternate';
    if (mode === 'total') return {text:data.elapsed,kind:'total'};
    var secondary = data.over ? data.overtime : data.remaining;
    var kind = data.over ? 'over' : 'left';
    if (mode === 'overtime') return {text:secondary,kind:kind};
    var total = seconds(data.totalSeconds,25,2,120);
    var other = seconds(data.secondarySeconds,5,1,60);
    var phase = Math.max(0,data.now-data.since) % (total+other);
    return phase < total ? {text:data.elapsed,kind:'total'} : {text:secondary,kind:kind};
  };
})();
