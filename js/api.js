window.App = window.App || {};
(function () {
  var A = App, IMG_MAX = 1600, images = Object.create(null);

  function request(url, options) {
    return Promise.resolve().then(function () {
      var backend = window.orc && window.orc.backend;
      if (!backend || typeof backend.fetch !== 'function') throw new Error('The Notes backend connection is unavailable. Reopen Notes and try again.');
      return backend.fetch(url, options || {});
    }).then(function (response) {
      return Promise.resolve().then(function () { return response.json(); }).catch(function () { return null; }).then(function (data) {
        if (!response.ok) throw new Error((data && data.error) || ('HTTP ' + response.status));
        if (data === null) throw new Error('The Notes backend returned an unreadable response.');
        return data;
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
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
        var ctx = canvas.getContext('2d'), png = file.type === 'image/png';
        if (!ctx) { resolve(file); return; }
        if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) { resolve(blob || file); }, png ? 'image/png' : 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function uploadBlob(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(reader.error || new Error('Could not read the image.')); };
      reader.onabort = function () { reject(new Error('Reading the image was cancelled.')); };
      reader.readAsDataURL(blob);
    }).then(function (base64) {
      return request('/api/images/fetch', {method:'POST', headers:{'Content-Type':'application/json'}, body:{base64:base64}});
    }).then(function (data) { return data.id; });
  }

  function loadImage(id) {
    if (images[id]) return images[id].promise;
    var entry = {url:'', promise:null};
    images[id] = entry;
    entry.promise = request('/api/images/' + encodeURIComponent(id) + '/data').then(function (data) {
      if (typeof data.base64 !== 'string' || !/^image\//.test(data.mime || '')) throw new Error('The image response is invalid.');
      var decoded = atob(data.base64), bytes = new Uint8Array(decoded.length);
      for (var i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
      entry.url = URL.createObjectURL(new Blob([bytes], {type:data.mime}));
      return entry.url;
    }).catch(function (error) {
      if (images[id] === entry) delete images[id];
      throw error;
    });
    return entry.promise;
  }

  function forgetImage(id) {
    var entry = images[id];
    if (entry && entry.url) URL.revokeObjectURL(entry.url);
    delete images[id];
  }

  A.api = {
    loadState:function () { return request('/api/state'); },
    saveState:function (state) { return request('/api/state', {method:'PUT', headers:{'Content-Type':'application/json'}, body:state}); },
    uploadBlob:uploadBlob,
    uploadImage:function (file) { return compress(file).then(uploadBlob); },
    importImage:function (data) { return request('/api/images/fetch', {method:'POST', headers:{'Content-Type':'application/json'}, body:data}).then(function (result) { return result.id; }); },
    deleteImage:function (id) { return request('/api/images/' + encodeURIComponent(id), {method:'DELETE'}); },
    imageUrl:function (id) { return '/img/' + encodeURIComponent(id); },
    loadImage:loadImage,
    forgetImage:forgetImage
  };
})();
