window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useState = U.useState;

  A.ImageBlock = function ImageBlock(props) {
    var page = props.page, b = props.b, index = props.index;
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
            var t = items[i].types.find(function (x) { return /^image\//.test(x); });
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
    function onKey(e) {
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); A.act.remove(page, index); var k = Math.max(0, index - 1); A.act.focus(page.blocks[k].id, 'end'); return; }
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
            <input type='url' placeholder='https://\u2026 image URL' aria-label='Image URL' value=${url} onInput=${function (e) { setUrl(e.target.value); }} />
            <button type='submit' class='btn' disabled=${busy}>Add URL</button>
          </form>
        </div>
        ${busy ? h`<div>Adding image\u2026</div>` : null}
        ${err ? h`<div class='img-err' role='alert'>${err}</div>` : null}
        <div>You can also drop an image file anywhere on the page.</div>
      </div>`;
    }
    return h`<div class='row'><div class='mark' contenteditable='false'></div>
      <div class='img-wrap' contenteditable='false' data-id=${b.id} tabindex='0' role=${b.src ? 'img' : 'group'} aria-label='Image' onKeyDown=${onKey}>${body}</div></div>`;
  };
})();
