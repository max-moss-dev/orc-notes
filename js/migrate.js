window.App = window.App || {};
(function () {
  var A = App;

  function idbGet(key) {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open('orc-notes-images', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('images'); };
      r.onerror = function () { reject(r.error); };
      r.onsuccess = function () {
        var q = r.result.transaction('images', 'readonly').objectStore('images').get(key);
        q.onsuccess = function () { q.result ? resolve(q.result) : reject(new Error('missing')); };
        q.onerror = function () { reject(q.error); };
      };
    });
  }

  /* One-time import of the old localStorage pages and IndexedDB images; the old copies stay as a backup. */
  A.migrate = {
    fromLocal: function () {
      var s = null;
      try { s = JSON.parse(localStorage.getItem('orc-notes-v1') || 'null'); } catch (e) { s = null; }
      if (!s || !Array.isArray(s.pages) || !s.pages.length) return Promise.resolve(null);
      var jobs = [];
      s.pages.forEach(function (p) {
        p.rev = 0;
        p.blocks.forEach(function (b) {
          b.rev = 0;
          if (b.type === 'img' && b.src) {
            jobs.push(idbGet(b.src).then(A.api.uploadBlob).then(function (id) { b.src = id; }).catch(function () { b.src = ''; }));
          }
        });
      });
      return Promise.all(jobs).then(function () { return { pages: s.pages, activeId: s.activeId }; });
    }
  };
})();
