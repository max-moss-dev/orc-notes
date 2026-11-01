window.App = window.App || {};
(function () {
  var A = App;
  var IMG_MAX = 1600;

  function request(url, opt) {
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok) throw new Error((d && d.error) || ('HTTP ' + r.status));
        return d;
      });
    });
  }

  function compress(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) { reject(new Error('This is not an image file')); return; }
      if (file.type === 'image/gif') { resolve(file); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { resolve(file); return; }
        var k = Math.min(1, IMG_MAX / Math.max(w, h));
        if (k === 1 && file.size < 1500000) { resolve(file); return; }
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        var ctx = c.getContext('2d'), png = file.type === 'image/png';
        if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { resolve(b || file); }, png ? 'image/png' : 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  A.api = {
    loadState: function () { return request('/api/state'); },
    saveState: function (s) {
      return request('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s), keepalive: JSON.stringify(s).length < 60000 });
    },
    uploadBlob: function (blob) {
      return request('/api/images', { method: 'POST', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob }).then(function (d) { return d.id; });
    },
    uploadImage: function (file) { return compress(file).then(A.api.uploadBlob); },
    importImage: function (data) {
      return request('/api/images/fetch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(function (d) { return d.id; });
    },
    deleteImage: function (id) { return request('/api/images/' + encodeURIComponent(id), { method: 'DELETE' }); },
    imageUrl: function (id) { return '/img/' + encodeURIComponent(id); }
  };
})();
