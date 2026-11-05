window.App = window.App || {};
(function () {
  var prefix = 'notes-island-bus-v1:', zone = window.orc && window.orc.environment && window.orc.environment.surface === 'island' ? 'island' : 'main';
  var listeners = [], seen = new Set(), nativeStop = null, generation = 0;
  function read(destination) {
    var raw = localStorage.getItem(prefix + destination);
    var list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  }
  function report(error) {
    if (App.setStatus) App.setStatus('Island connection: ' + error.message, true);
    else { var element = document.getElementById('error'); if (element) element.textContent = 'Island connection: ' + error.message; }
  }
  function deliver(envelope) {
    if (!envelope || !envelope.id || seen.has(envelope.id)) return;
    seen.add(envelope.id);
    if (seen.size > 512) seen.delete(seen.values().next().value);
    listeners.slice().forEach(function (callback) {
      try { callback({type:'message',data:envelope.data}); } catch (error) { report(error); }
    });
  }
  function poll() {
    try { read(zone).forEach(deliver); } catch (error) { report(error); }
  }
  try { read(zone).forEach(function (item) { seen.add(item.id); }); } catch (error) { report(error); }
  App.islandTransport = {
    post:function (data,destination) {
      return Promise.resolve().then(function () {
        var envelope = {id:Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),data:data};
        var list = read(destination); list.push(envelope);
        localStorage.setItem(prefix + destination,JSON.stringify(list.slice(-64)));
        var native = window.orc && window.orc.surfaces;
        if (native && native.post) Promise.resolve().then(function () {
          return native.post({source:'notes-transport',envelope:envelope},destination);
        }).catch(function () { /* The shared storage channel remains available. */ });
      });
    },
    on:function (callback) {
      listeners.push(callback); poll();
      return function () { listeners = listeners.filter(function (item) { return item !== callback; }); };
    }
  };
  function connectNative() {
    var native = window.orc && window.orc.surfaces, version = ++generation;
    if (!native || !native.on) return;
    Promise.resolve().then(function () {
      return native.on(function (event) {
        if (!event || event.type !== 'message') return;
        var data = event.data;
        if (data && data.source === 'notes-transport') deliver(data.envelope);
        else listeners.slice().forEach(function (callback) { try { callback(event); } catch (error) { report(error); } });
      });
    }).then(function (cleanup) {
      if (version !== generation) { if (typeof cleanup === 'function') cleanup(); return; }
      nativeStop = typeof cleanup === 'function' ? cleanup : null;
    }).catch(function () { /* Storage provides the same message delivery. */ });
  }
  var timer = setInterval(poll,150);
  window.addEventListener('storage',function (event) { if (event.key === prefix + zone) poll(); });
  window.addEventListener('pagehide',function () {
    generation++; clearInterval(timer);
    if (nativeStop) Promise.resolve().then(nativeStop).catch(report);
    nativeStop = null;
  });
  window.addEventListener('pageshow',function (event) {
    if (!event.persisted) return;
    timer = setInterval(poll,150); connectNative(); poll();
  });
  connectNative();
})();