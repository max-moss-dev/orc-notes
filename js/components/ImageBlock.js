window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  function pngOf(img) {
    return new Promise(function (resolve, reject) {
      if (!img || !img.naturalWidth) { reject(new Error('the image is not loaded')); return; }
      var c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('could not encode the image')); }, 'image/png');
    });
  }
  function copyImage(wrap) {
    var cb = navigator.clipboard;
    if (!cb || !cb.write || !window.ClipboardItem) return Promise.reject(new Error('this view cannot copy images'));
    return cb.write([new window.ClipboardItem({ 'image/png': pngOf(wrap && wrap.querySelector('img')) })]);
  }
  function clamp(n) { return Math.max(10, Math.min(100, n)); }
  A.ImageBlock = function ImageBlock(props) {
    var page = props.page, b = props.b, index = props.index;
    var ref = U.useRef(null), frameRef = U.useRef(null), resizeRef = U.useRef(null);
    var st = U.useState(''), err = st[0], setErr = st[1];
    var bs = U.useState(false), busy = bs[0], setBusy = bs[1];
    var us = U.useState(''), url = us[0], setUrl = us[1];
    var width = Number(b.imageWidth) > 0 ? clamp(Number(b.imageWidth)) : 0;
    U.useEffect(function () { return function () { if (resizeRef.current) resizeRef.current(); }; }, [b.id, page.id]);
    function run(task) {
      setBusy(true); setErr('');
      return task().then(function (id) { A.act.setImage(page, b, id); })
        .catch(function (e) { setErr(e.message || String(e)); })
        .then(function () { setBusy(false); });
    }
    function onFile(e) {
      var f = A.dom.imageFrom(e.target.files); e.target.value = '';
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
    function saveWidth(value) {
      var next = value ? Math.round(clamp(value) * 10) / 10 : 0;
      if ((Number(b.imageWidth) || 0) === next) return;
      if (next) b.imageWidth = next; else delete b.imageWidth;
      A.act.touch(page);
    }
    function resize(e) {
      if (e.button !== 0 || resizeRef.current) return;
      e.preventDefault(); e.stopPropagation();
      var frame = frameRef.current, wrap = ref.current;
      if (!frame || !wrap) return;
      var available = wrap.getBoundingClientRect().width;
      if (!available) return;
      var initial = frame.getBoundingClientRect().width, x = e.clientX, next = initial / available * 100, moved = false;
      var oldWidth = frame.style.width, oldSized = frame.classList.contains('sized'), pointer = e.pointerId;
      frame.classList.add('resizing');
      function move(ev) {
        if (ev.pointerId !== pointer) return;
        ev.preventDefault();
        if (!moved && Math.abs(ev.clientX - x) < 2) return;
        moved = true; next = clamp((initial + ev.clientX - x) / available * 100);
        frame.classList.add('sized'); frame.style.width = next + '%';
      }
      function clean() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', cancel);
        document.removeEventListener('keydown', key, true);
        window.removeEventListener('blur', cancel);
        frame.classList.remove('resizing'); resizeRef.current = null;
      }
      function cancel() { clean(); frame.style.width = oldWidth; frame.classList.toggle('sized', oldSized); }
      function up(ev) { if (ev.pointerId !== pointer) return; move(ev); clean(); if (moved) saveWidth(next); }
      function key(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancel(); } }
      resizeRef.current = cancel;
      document.addEventListener('pointermove', move, { passive: false });
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', cancel);
      document.addEventListener('keydown', key, true);
      window.addEventListener('blur', cancel);
    }
    function resizeKey(e) {
      e.stopPropagation();
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      var frame = frameRef.current, wrap = ref.current;
      if (!frame || !wrap) return;
      var available = wrap.getBoundingClientRect().width;
      if (!available) return;
      var current = width || frame.getBoundingClientRect().width / available * 100;
      saveWidth(e.key === 'Home' ? 10 : e.key === 'End' ? 100 : current + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 2));
    }
    function removeSelf() {
      var i = page.blocks.indexOf(b); if (i < 0) return;
      A.act.remove(page, i); A.act.focus(page.blocks[Math.max(0, i - 1)].id, 'end');
    }
    function onDown(e) {
      if (!b.src || e.button !== 0 || (e.target.closest && e.target.closest('button'))) return;
      e.preventDefault(); if (ref.current) A.dom.focus(ref.current);
    }
    function onKey(e) {
      if (e.target !== e.currentTarget) return;
      var mod = (e.metaKey || e.ctrlKey) && !e.altKey, key = (e.key || '').toLowerCase();
      if (mod && (key === 'c' || key === 'x') && b.src && !err) {
        e.preventDefault();
        copyImage(ref.current).then(function () { if (key === 'x') removeSelf(); else A.setStatus('Image copied'); })
          .catch(function (er) { A.setStatus('Could not copy the image: ' + ((er && er.message) || er), true); });
        return;
      }
      if (mod) return;
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeSelf(); return; }
      if (e.key === 'Enter' && b.src) { e.preventDefault(); var nb = A.act.insert(page, index + 1, A.blk('p', '')); A.act.focus(nb.id, 'start'); return; }
      if (e.key === 'ArrowDown' && page.blocks[index + 1]) { e.preventDefault(); A.act.focus(page.blocks[index + 1].id, 'start'); }
      if (e.key === 'ArrowUp' && page.blocks[index - 1]) { e.preventDefault(); A.act.focus(page.blocks[index - 1].id, 'end'); }
    }
    var body;
    if (b.src) {
      body = err ? h`<div class='img-empty'><div class='img-err' role='alert'>${err}</div></div>` : h`<div ref=${frameRef} class=${'image-frame' + (width ? ' sized' : '')} style=${width ? { width: width + '%' } : {}}>
        <img src=${A.api.imageUrl(b.src)} alt='' draggable='false' onError=${function () { setErr('The image file is missing.'); }} />
        ${width ? h`<button type='button' class='btn image-reset' onClick=${function () { saveWidth(0); }}>Original size</button>` : null}
        <button type='button' class='image-resize' data-cursor='ew-resize' aria-label='Resize image. Drag or use Left and Right arrow keys.' title='Drag to resize · Arrow keys adjust width · Escape cancels' onPointerDown=${resize} onKeyDown=${resizeKey}><svg viewBox='0 0 20 20' aria-hidden='true'><path d='M5 15 15 5M9 15h6V9'/></svg></button>
      </div>`;
    } else {
      body = h`<div class='img-empty'><div>Add an image</div><div class='img-actions'>
        <label class='btn'>Choose file<input type='file' accept='image/*' class='sr-file' aria-label='Choose an image file' onChange=${onFile} disabled=${busy} /></label>
        <button type='button' class='btn' onClick=${onClipboard} disabled=${busy}>Paste from clipboard</button>
        <form class='img-url' onSubmit=${onUrl}><input type='url' placeholder='https://… image URL' aria-label='Image URL' value=${url} onInput=${function (e) { setUrl(e.target.value); }} /><button type='submit' class='btn' disabled=${busy}>Add URL</button></form>
      </div>${busy ? h`<div>Adding image…</div>` : null}${err ? h`<div class='img-err' role='alert'>${err}</div>` : null}<div>You can also drop an image file anywhere on the page.</div></div>`;
    }
    return h`<div ref=${ref} class='img-wrap' contenteditable='false' data-id=${b.id} tabindex='0' role='group' aria-label='Image' onMouseDown=${onDown} onKeyDown=${onKey}>${body}</div>`;
  };
})();
