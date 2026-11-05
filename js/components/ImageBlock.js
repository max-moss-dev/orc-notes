window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  function pngOf(img) {
    return new Promise(function (resolve, reject) {
      if (!img || !img.naturalWidth) { reject(new Error('the image is not loaded')); return; }
      var canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      var ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('could not create an image canvas')); return; }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(function (blob) { if (blob) resolve(blob); else reject(new Error('could not encode the image')); }, 'image/png');
    });
  }
  function copyImage(wrap) {
    var cb = navigator.clipboard;
    if (!cb || !cb.write || !window.ClipboardItem) return Promise.reject(new Error('this view cannot copy images'));
    return cb.write([new window.ClipboardItem({'image/png':pngOf(wrap && wrap.querySelector('img'))})]);
  }
  function clamp(n) { return Math.max(10, Math.min(100, n)); }
  A.ImageBlock = function ImageBlock(props) {
    var page = props.page, b = props.b, index = props.index;
    var ref = U.useRef(null), frameRef = U.useRef(null), resizeRef = U.useRef(null);
    var st = U.useState(''), err = st[0], setErr = st[1];
    var bs = U.useState(false), busy = bs[0], setBusy = bs[1];
    var us = U.useState(''), url = us[0], setUrl = us[1];
    var ms = U.useState({id:'',url:'',error:''}), media = ms[0], setMedia = ms[1];
    var rs = U.useState(0), retry = rs[0], setRetry = rs[1];
    var width = Number(b.imageWidth) > 0 ? clamp(Number(b.imageWidth)) : 0;
    U.useEffect(function () { return function () { if (resizeRef.current) resizeRef.current(); }; }, [b.id,page.id]);
    U.useEffect(function () {
      var live = true, id = b.src;
      if (!id) { setMedia({id:'',url:'',error:''}); return; }
      setMedia({id:id,url:'',error:''});
      A.api.loadImage(id).then(function (value) { if (live) setMedia({id:id,url:value,error:''}); }, function (error) {
        if (live) setMedia({id:id,url:'',error:error.message || String(error)});
      });
      return function () { live = false; };
    }, [b.src,retry]);
    function run(task) {
      setBusy(true); setErr('');
      return task().then(function (id) { A.act.setImage(page,b,id); }).catch(function (error) { setErr(error.message || String(error)); }).then(function () { setBusy(false); });
    }
    function onFile(e) {
      var file = A.dom.imageFrom(e.target.files); e.target.value = '';
      if (!file) { setErr('Pick an image file.'); return; }
      run(function () { return A.api.uploadImage(file); });
    }
    function onClipboard() {
      if (!navigator.clipboard || !navigator.clipboard.read) { setErr('This view cannot read the clipboard. Use Choose file or an image URL.'); return; }
      run(function () {
        return navigator.clipboard.read().then(function (items) {
          for (var i = 0; i < items.length; i++) {
            var type = items[i].types.find(function (value) { return /^image[/]/.test(value); });
            if (type) return items[i].getType(type).then(function (blob) { return A.api.uploadImage(blob); });
          }
          throw new Error('The clipboard has no image.');
        });
      });
    }
    function onUrl(e) { e.preventDefault(); if (!url.trim()) { setErr('Enter an image URL.'); return; } run(function () { return A.api.importImage({url:url.trim()}); }); }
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
        ev.preventDefault(); if (!moved && Math.abs(ev.clientX-x) < 2) return;
        moved = true; next = clamp((initial+ev.clientX-x) / available * 100);
        frame.classList.add('sized'); frame.style.width = next + '%';
      }
      function clean() {
        document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',up);
        document.removeEventListener('pointercancel',cancel); document.removeEventListener('keydown',key,true);
        window.removeEventListener('blur',cancel); frame.classList.remove('resizing'); resizeRef.current = null;
      }
      function cancel() { clean(); frame.style.width = oldWidth; frame.classList.toggle('sized',oldSized); }
      function up(ev) { if (ev.pointerId !== pointer) return; move(ev); clean(); if (moved) saveWidth(next); }
      function key(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancel(); } }
      resizeRef.current = cancel;
      document.addEventListener('pointermove',move,{passive:false}); document.addEventListener('pointerup',up);
      document.addEventListener('pointercancel',cancel); document.addEventListener('keydown',key,true); window.addEventListener('blur',cancel);
    }
    function resizeKey(e) {
      e.stopPropagation();
      if (['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key) === -1) return;
      e.preventDefault(); var frame = frameRef.current, wrap = ref.current;
      if (!frame || !wrap) return;
      var available = wrap.getBoundingClientRect().width;
      if (!available) return;
      var current = width || frame.getBoundingClientRect().width / available * 100;
      saveWidth(e.key === 'Home' ? 10 : e.key === 'End' ? 100 : current + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 2));
    }
    function removeSelf() { var i = page.blocks.indexOf(b); if (i < 0) return; A.act.remove(page,i); A.act.focus(page.blocks[Math.max(0,i-1)].id,'end'); }
    function onDown(e) { if (!b.src || e.button !== 0 || (e.target.closest && e.target.closest('button'))) return; e.preventDefault(); if (ref.current) A.dom.focus(ref.current); }
    function onKey(e) {
      if (e.target !== e.currentTarget) return;
      var mod = (e.metaKey || e.ctrlKey) && !e.altKey, key = (e.key || '').toLowerCase();
      if (mod && (key === 'c' || key === 'x') && b.src && !err) {
        e.preventDefault(); copyImage(ref.current).then(function () { if (key === 'x') removeSelf(); else A.setStatus('Image copied'); }).catch(function (error) { A.setStatus('Could not copy the image: ' + (error.message || String(error)),true); }); return;
      }
      if (mod) return;
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeSelf(); return; }
      if (e.key === 'Enter' && b.src) { e.preventDefault(); var next = A.act.insert(page,index+1,A.blk('p','')); A.act.focus(next.id,'start'); return; }
      if (e.key === 'ArrowDown' && page.blocks[index+1]) { e.preventDefault(); A.act.focus(page.blocks[index+1].id,'start'); }
      if (e.key === 'ArrowUp' && page.blocks[index-1]) { e.preventDefault(); A.act.focus(page.blocks[index-1].id,'end'); }
    }
    function reloadImage() { A.api.forgetImage(b.src); setErr(''); setRetry(function (value) { return value+1; }); }
    var body, imageError = media.id === b.src ? media.error : '', imageReady = media.id === b.src && !!media.url;
    if (b.src) {
      if (err || imageError) body = h`<div class='img-empty'><div class='img-err' role='alert'>${err || imageError}</div><div><button type='button' class='btn' onClick=${reloadImage}>Retry image</button></div></div>`;
      else if (!imageReady) body = h`<div class='img-empty' role='status'>Loading image…</div>`;
      else body = h`<div ref=${frameRef} class=${'image-frame' + (width ? ' sized' : '')} style=${width ? {width:width+'%'} : {}}>
        <img src=${media.url} alt='' draggable='false' onError=${function () { setMedia({id:b.src,url:'',error:'The image could not be displayed. Try loading it again.'}); }} />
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
