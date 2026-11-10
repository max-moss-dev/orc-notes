window.App = window.App || {};
/* One icon picker for to-dos and pages. Built-in icons plus the user's own generated ones, kept in a shared library
   (localStorage 'notes.icons.custom', also read by the island page). A generated icon can be regenerated or removed;
   a pasted or dropped image can guide the generation. Open it with
   window.dispatchEvent(new CustomEvent('notes:icon-pick', {detail: {kind: 'todo'|'page', id, left, top}})). */
(function () {
  var A = App, S = A.store, U = window.OrcUI, h = U.html, orc = window.orc || {};
  var LIBRARY = 'notes.icons.custom';
  var SF = { idea: 'lightbulb.fill', info: 'info.circle.fill', warning: 'exclamationmark.triangle.fill', check: 'checkmark.circle.fill',
    star: 'star.fill', zap: 'bolt.fill', flag: 'flag.fill', pin: 'pin.fill', bookmark: 'bookmark.fill', heart: 'heart.fill',
    bell: 'bell.fill', quote: 'quote.opening', lock: 'lock.fill', fire: 'flame.fill', sparkles: 'sparkles', note: 'note.text' };
  function prevent(e) { e.preventDefault(); }

  /* ---------- Library ---------- */
  function library() { try { var v = JSON.parse(localStorage.getItem(LIBRARY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function saveLibrary(list) {
    try { localStorage.setItem(LIBRARY, JSON.stringify(list)); }
    catch (e) { throw new Error('No room left for more icons. Remove one first.'); }
  }
  /* Everything that shows an icon: to-dos and pages. */
  function holders(fn) {
    S.pages.forEach(function (page) {
      fn(page, page, 'pageIcon');
      page.blocks.forEach(function (b) { if (b.type === 'todo') fn(page, b, 'todoIcon'); });
    });
  }
  function replaceEverywhere(id, icon) {
    var touched = [];
    holders(function (page, owner, field) {
      var cur = owner[field];
      if (!cur || cur.custom !== id) return;
      if (icon) owner[field] = icon; else delete owner[field];
      if (touched.indexOf(page) === -1) touched.push(page);
    });
    touched.forEach(function (page) { A.act.touch(page); });
  }
  A.icons = {
    SF: SF, library: library,
    sf: function (icon) { return icon && (icon.sf || SF[icon.k]) || ''; },
    view: function (icon, cls) {
      if (!icon) return null;
      return icon.image ? h`<img class=${cls || ''} src=${icon.image} alt='' />` : h`<span class=${cls || ''}>${A.iconSvg(icon.k)}</span>`;
    }
  };

  function readImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('Paste or drop an image.')); return; }
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error('The image could not be read.')); };
      reader.readAsDataURL(file);
    }).then(function (url) { return fit(url, 1024, false); });
  }
  /* Draws an image into a square (icons) or within a max size (references), as a PNG data URL. */
  function fit(dataURL, size, square) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, size / Math.max(img.width, img.height)), w = Math.round(img.width * k), hh = Math.round(img.height * k);
        var c = document.createElement('canvas'); c.width = square ? size : w; c.height = square ? size : hh;
        var ctx = c.getContext('2d');
        if (square) { k = Math.min(size / img.width, size / img.height); w = img.width * k; hh = img.height * k; ctx.drawImage(img, (size - w) / 2, (size - hh) / 2, w, hh); }
        else ctx.drawImage(img, 0, 0, w, hh);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = function () { reject(new Error('The image could not be read.')); };
      img.src = dataURL;
    });
  }
  /* Looks for generated icons. White is the default: it matches the built-in line icons on the dark page. */
  var STYLES = [
    { k: 'white', label: 'White', text: 'A single minimal icon in pure white (#FFFFFF) only, no other colours: clean rounded line strokes or simple solid white shapes, like a system symbol.' },
    { k: 'black', label: 'Black', text: 'A single minimal icon in pure black (#000000) only, no other colours: clean rounded line strokes or simple solid black shapes, like a system symbol.' },
    { k: 'colour', label: 'Colour', text: 'A single app-style icon with flat colours and rounded shapes.' },
    { k: '3d', label: '3D', text: 'A single soft 3D icon with smooth rounded forms, gentle lighting and pleasant colours.' }
  ];
  var STYLE_KEY = 'notes.icons.style';
  function styleOf(k) { return STYLES.find(function (x) { return x.k === k; }) || STYLES[0]; }
  function lastStyle() { try { return styleOf(localStorage.getItem(STYLE_KEY)).k; } catch (e) { return STYLES[0].k; } }
  function keepStyle(k) { try { localStorage.setItem(STYLE_KEY, k); } catch (e) {} }
  var busyCount = 0;
  function generate(prompt, reference, style) {
    if (!orc.ai || !orc.ai.generateImage) return Promise.reject(new Error('Image generation needs a newer Orc.'));
    var text = styleOf(style).text + ' It shows: ' + prompt + '. One bold, simple, centered symbol, no text, no frame, no background, transparent background.'
      + (reference ? ' Use the attached image as the reference for the subject' + (style === 'colour' || style === '3d' ? ' and style.' : ', but keep the colour rule above.') : '');
    var options = { prompt: text, transparent: true };
    if (reference) options.images = [reference];
    busyCount++;
    return Promise.resolve(orc.ai.generateImage(options))
      .then(function (r) { return fit(r.dataURL, 64, true); })
      .finally(function () { busyCount--; });
  }

  /* ---------- Targets ---------- */
  function target(t) {
    if (!t) return null;
    if (t.kind === 'page') { var p = A.act.find(t.id); return p ? { page: p, owner: p, field: 'pageIcon', label: (p.title || '').trim() || 'Untitled' } : null; }
    for (var i = 0; i < S.pages.length; i++) {
      var b = S.pages[i].blocks.find(function (x) { return x.id === t.id; });
      if (b) return { page: S.pages[i], owner: b, field: 'todoIcon', label: (b.text || '').trim() };
    }
    return null;
  }

  function Picker(props) {
    var t = target(props.target);
    var ps = U.useState(t ? t.label : ''), prompt = ps[0], setPrompt = ps[1];
    var rs = U.useState(null), reference = rs[0], setReference = rs[1];
    var ss = U.useState(lastStyle()), style = ss[0], setStyle = ss[1];
    var bs = U.useState(''), busy = bs[0], setBusy = bs[1];
    var es = U.useState(''), error = es[0], setError = es[1];
    var vs = U.useState(0), version = vs[0], setVersion = vs[1];
    var ref = U.useRef(null);
    U.useEffect(function () {
      function outside(e) { if (!busy && ref.current && !ref.current.contains(e.target)) props.close(); }
      function key(e) { if (e.key === 'Escape' && !busy) { e.preventDefault(); e.stopImmediatePropagation(); props.close(); } }
      document.addEventListener('mousedown', outside); document.addEventListener('keydown', key, true);
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key, true); };
    }, [busy]);
    if (!t) return null;
    var cur = t.owner[t.field] || {}, own = library();
    function fail(err) { var text = (err && err.message) || String(err); setError(text); A.setStatus('Icon: ' + text, true); }
    function choose(icon) { t.owner[t.field] = icon; A.act.touch(t.page); props.close(); }
    function pick(item) { choose({ custom: item.id, image: item.image }); }
    function onPaste(e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && /^image\//.test(items[i].type)) {
          e.preventDefault();
          readImage(items[i].getAsFile()).then(function (url) { setReference(url); setError(''); }).catch(fail);
          return;
        }
      }
    }
    function onDrop(e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !/^image\//.test(file.type)) return;
      e.preventDefault(); e.stopPropagation();
      readImage(file).then(function (url) { setReference(url); setError(''); }).catch(fail);
    }
    function make(e) {
      e.preventDefault();
      if (busyCount) { setError('An icon is already being generated.'); return; }
      if (!prompt.trim() && !reference) { setError('Describe the icon or paste an image.'); return; }
      setBusy('new'); setError(''); A.setStatus('Generating an icon…');
      generate(prompt.trim() || 'the attached image', reference, style).then(function (image) {
        var item = { id: 'g-' + Date.now().toString(36), image: image, prompt: prompt.trim(), reference: !!reference, style: style };
        saveLibrary(library().concat([item]));
        A.setStatus('Icon generated and added to your icons.');
        pick(item);
      }).catch(fail).finally(function () { setBusy(''); });
    }
    function regenerate(item, e) {
      e.stopPropagation();
      if (busyCount) { setError('An icon is already being generated.'); return; }
      setBusy(item.id); setError(''); A.setStatus('Generating a new version…');
      generate(item.prompt || prompt.trim() || 'an icon', reference, item.style || style).then(function (image) {
        saveLibrary(library().map(function (x) { return x.id === item.id ? Object.assign({}, x, { image: image }) : x; }));
        replaceEverywhere(item.id, { custom: item.id, image: image });
        A.setStatus('Icon replaced everywhere it is used.'); setVersion(version + 1);
      }).catch(fail).finally(function () { setBusy(''); });
    }
    function removeItem(item, e) {
      e.stopPropagation();
      try { saveLibrary(library().filter(function (x) { return x.id !== item.id; })); } catch (err) { fail(err); return; }
      replaceEverywhere(item.id, null);
      A.setStatus('Icon removed.'); setVersion(version + 1);
    }
    var working = !!busy;
    return h`<section ref=${ref} class='timer-pop limit-dialog todo-extra-dialog icon-picker' role='dialog' aria-label='Choose an icon'
      style=${{ top: props.top + 'px', left: props.left + 'px' }} onDragOver=${function (e) { if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') !== -1) e.preventDefault(); }} onDrop=${onDrop}>
      <div class='timer-pop-head'><h2>${t.field === 'pageIcon' ? 'Page icon' : 'To-do icon'}</h2><button type='button' class='timer-pop-close' aria-label='Close' disabled=${working} onClick=${props.close}>×</button></div>
      <div class='icon-grid' role='listbox' aria-label='Icons'>
        ${A.ICONS.map(function (i) {
          return h`<button key=${i.k} type='button' role='option' aria-selected=${cur.k === i.k ? 'true' : 'false'} class=${'ip' + (cur.k === i.k ? ' on' : '')} title=${i.label} aria-label=${i.label} disabled=${working}
            onMouseDown=${prevent} onClick=${function () { choose({ k: i.k, sf: SF[i.k] || 'checklist' }); }}>${A.iconSvg(i.k)}</button>`;
        })}
        ${own.map(function (item) {
          return h`<div key=${item.id} class=${'ip own' + (cur.custom === item.id ? ' on' : '') + (busy === item.id ? ' busy' : '')}>
            <button type='button' role='option' class='own-pick' title=${item.prompt || 'Generated icon'} aria-label=${'Generated icon: ' + (item.prompt || 'no description')} disabled=${working}
              onMouseDown=${prevent} onClick=${function () { pick(item); }}><img src=${item.image} alt='' /></button>
            <button type='button' class='own-act own-redo' title='Generate a new version' aria-label='Generate a new version of this icon' disabled=${working} onMouseDown=${prevent} onClick=${function (e) { regenerate(item, e); }}>↻</button>
            <button type='button' class='own-act own-del' title='Remove this icon' aria-label='Remove this icon' disabled=${working} onMouseDown=${prevent} onClick=${function (e) { removeItem(item, e); }}>×</button>
          </div>`;
        })}
      </div>
      <form class='timer-edit' onSubmit=${make}>
        <label>Generate an icon<input type='text' value=${prompt} disabled=${working} placeholder='What the icon shows · paste an image as a reference' onPaste=${onPaste}
          onInput=${function (e) { setPrompt(e.target.value); setError(''); }} /></label>
        <div class='icon-styles' role='radiogroup' aria-label='Icon style'>${STYLES.map(function (x) {
          return h`<button key=${x.k} type='button' role='radio' aria-checked=${style === x.k ? 'true' : 'false'} class=${'icon-style s-' + x.k + (style === x.k ? ' on' : '')} disabled=${working}
            onMouseDown=${prevent} onClick=${function () { setStyle(x.k); keepStyle(x.k); }}><i aria-hidden='true'></i>${x.label}</button>`;
        })}</div>
        ${reference ? h`<div class='icon-ref'><img src=${reference} alt='Reference image' /><span>Reference image</span><button type='button' class='btn' disabled=${working} onClick=${function () { setReference(null); }}>Remove</button></div>` : h`<div class='icon-hint'>Paste (⌘V) or drop an image to use it as a reference.</div>`}
        ${working ? h`<div class='todo-extra-busy' role='status'>Generating… this takes up to a minute and a half.</div>` : null}
        ${error ? h`<div class='timer-error' role='alert'>${error}</div>` : null}
        <div class='timer-edit-actions'><button type='submit' class='btn' disabled=${working}>${busy === 'new' ? 'Generating…' : 'Generate'}</button>${t.owner[t.field] ? h`<button type='button' class='btn' disabled=${working} onClick=${function () { delete t.owner[t.field]; A.act.touch(t.page); props.close(); }}>No icon</button>` : null}</div>
      </form>
    </section>`;
  }

  function Host() {
    var st = U.useState(null), open = st[0], setOpen = st[1];
    U.useEffect(function () {
      function show(e) {
        var d = e.detail || {};
        setOpen({ target: { kind: d.kind, id: d.id }, left: Math.max(8, Math.min(d.left || 8, innerWidth - 348)), top: Math.max(8, Math.min((d.top || 8) + 6, innerHeight - 460)) });
      }
      window.addEventListener('notes:icon-pick', show);
      return function () { window.removeEventListener('notes:icon-pick', show); };
    }, []);
    if (!open) return null;
    return h`<${Picker} key=${open.target.kind + open.target.id} target=${open.target} left=${open.left} top=${open.top} close=${function () { setOpen(null); }} />`;
  }
  var root = document.createElement('div'); root.className = 'icon-picker-root';
  document.body.appendChild(root);
  U.render(h`<${Host} />`, root);

  A.pickIcon = function (kind, id, el) {
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 80, bottom: 80 };
    window.dispatchEvent(new CustomEvent('notes:icon-pick', { detail: { kind: kind, id: id, left: r.left, top: r.bottom } }));
  };

  /* ---------- Page icon above the title ---------- */
  A.PageIcon = function PageIcon(props) {
    var p = props.page, icon = p.pageIcon;
    return h`<div class=${'page-icon-row' + (icon ? ' has' : '')}>
      <button type='button' class=${icon ? 'page-icon' : 'page-icon-add'} title=${icon ? 'Change page icon' : 'Add an icon'} aria-label=${icon ? 'Change page icon' : 'Add page icon'}
        onMouseDown=${prevent} onClick=${function (e) { A.pickIcon('page', p.id, e.currentTarget); }}>${icon ? A.icons.view(icon) : h`<span>☺</span><span>Add icon</span>`}</button>
    </div>`;
  };
})();
