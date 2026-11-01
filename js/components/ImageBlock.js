window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useState = U.useState, useRef = U.useRef;

  function pngOf(img) {
    return new Promise(function (resolve, reject) {
      if (!img || !img.naturalWidth) { reject(new Error('the image is not loaded')); return; }
      var c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('could not encode the image')); }, 'image/png');
    });
  }
  /* Copies the image as PNG, the image format a web view can put on the macOS clipboard. */
  function copyImage(wrap) {
    var cb = navigator.clipboard;
    if (!cb || !cb.write || !window.ClipboardItem) return Promise.reject(new Error('this view cannot copy images'));
    var img = wrap && wrap.querySelector('img');
    return cb.write([new window.ClipboardItem({ 'image/png': pngOf(img) })]);
  }

  A.ImageBlock = function ImageBlock(props) {
    var page = props.page, b = props.b, index = props.index;
    var ref = useRef(null);
    var st = useState(''), err = st[0], setErr = st[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var us = useState(''), url = us[0], setUrl = us[1];

    function run(task) {
      setBusy(true); setErr('');
      return task().then(function (id) { A.act.setImage(page, b, id); })
        .catch(function (e) { setErr(e.message || String(e)); })
        .then(function () { setBusy(false); });
    }
    function onFile(e) {
      var f = A.dom.imageFrom(e.target.files);
      e.target.value = '';
      if (!f) { setErr('Pick an image file.'); return; }
      run(function () { return A.api.uploadImage(f); });
    }
    function onClipboard() {
      if (!navigator.clipboard || !navigator.clipboard.read) { setErr('This view cannot read the clipboard. Use Choose file or an image URL.'); return; }
      run(function () {
        return navigator.clipboard.read().then(function (items) {
          for (var i = 0; i < items.length; i++) {
            var t = items[i].types.find(function (x) { return /^image[/]/.test(x); });
            if (t) return items[i].getType(t).then(function (blob) { return A.api.uploadImage(blob); });
          }
          throw new Error('The clipboard has no image.');
        });
      });
    }
    function onUrl(e) {
      e.preventDefault();
      if (!url.trim()) { setErr('Enter an image URL.'); return; }
      run(function () { return A.api.importImage({ url: url.trim() }); });
    }
    function removeSelf() {
      var i = page.blocks.indexOf(b);
      if (i < 0) return;
      A.act.remove(page, i);
      A.act.focus(page.blocks[Math.max(0, i - 1)].id, 'end');
    }
    /* A click on a shown image selects it as one object: accent ring, keyboard focus, no text caret. */
    function onDown(e) {
      if (!b.src || e.button !== 0) return;
      e.preventDefault();
      if (ref.current) A.dom.focus(ref.current);
    }
    function onKey(e) {
      if (e.target !== e.currentTarget) return;
      var mod = (e.metaKey || e.ctrlKey) && !e.altKey, key = (e.key || '').toLowerCase();
      if (mod && (key === 'c' || key === 'x') && b.src && !err) {
        e.preventDefault();
        copyImage(ref.current).then(function () {
          if (key === 'x') removeSelf(); else A.setStatus('Image copied');
        }).catch(function (er) { A.setStatus('Could not copy the image: ' + ((er && er.message) || er), true); });
        return;
      }
      if (mod) return;
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeSelf(); return; }
      if (e.key === 'Enter' && b.src) {
        e.preventDefault();
        var nb = A.act.insert(page, index + 1, A.blk('p', ''));
        A.act.focus(nb.id, 'start');
        return;
      }
      if (e.key === 'ArrowDown' && page.blocks[index + 1]) { e.preventDefault(); A.act.focus(page.blocks[index + 1].id, 'start'); }
      if (e.key === 'ArrowUp' && page.blocks[index - 1]) { e.preventDefault(); A.act.focus(page.blocks[index - 1].id, 'end'); }
    }

    var body;
    if (b.src) {
      body = h`<img src=${A.api.imageUrl(b.src)} alt='' draggable='false' onError=${function () { setErr('The image file is missing.'); }} />`;
      if (err) body = h`<div class='img-empty'><div class='img-err'>${err}</div></div>`;
    } else {
      body = h`<div class='img-empty'>
        <div>Add an image</div>
        <div class='img-actions'>
          <label class='btn'>Choose file<input type='file' accept='image/*' class='sr-file' aria-label='Choose an image file' onChange=${onFile} disabled=${busy} /></label>
          <button type='button' class='btn' onClick=${onClipboard} disabled=${busy}>Paste from clipboard</button>
          <form class='img-url' onSubmit=${onUrl}>
            <input type='url' placeholder='https://… image URL' aria-label='Image URL' value=${url} onInput=${function (e) { setUrl(e.target.value); }} />
            <button type='submit' class='btn' disabled=${busy}>Add URL</button>
          </form>
        </div>
        ${busy ? h`<div>Adding image…</div>` : null}
        ${err ? h`<div class='img-err' role='alert'>${err}</div>` : null}
        <div>You can also drop an image file anywhere on the page.</div>
      </div>`;
    }
    return h`<div ref=${ref} class='img-wrap' contenteditable='false' data-id=${b.id} tabindex='0' role=${b.src ? 'img' : 'group'} aria-label='Image'
      onMouseDown=${onDown} onKeyDown=${onKey}>${body}</div>`;
  };
})();
