window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect;
  /* Offset of each mark kind: [top from the line's top, left from the page text's left edge]. */
  var AT = { dot: [9, 7], todo: [4, 1], num: [0, 0], bar: [4, 2], bulb: [14, 14] };
  function put(m, prop, v) { if (m.style[prop] !== v) m.style[prop] = v; }
  function prevent(e) { e.preventDefault(); }

  /* Checkboxes, bullet dots, list numbers, quote bars, callout icons, to-do timers and the code layers sit here, outside the editable surface, level with their lines. */
  function place() {
    var box = document.querySelector('.marks'), hs = document.getElementById('blocks');
    if (!box || !hs) return;
    var x0 = hs.offsetLeft, shown = {};
    Array.prototype.forEach.call(box.children, function (m) {
      if (!m.hasAttribute('data-for')) return;
      var id = m.getAttribute('data-for'), el = A.dom.byId(id);
      put(m, 'visibility', el ? '' : 'hidden');
      if (!el) return;
      var kind = m.getAttribute('data-k');
      if (kind === 'hl') {
        shown[id] = 1;
        put(m, 'top', el.offsetTop + 'px'); put(m, 'left', el.offsetLeft + 'px');
        put(m, 'width', el.offsetWidth + 'px'); put(m, 'height', el.offsetHeight + 'px');
        return;
      }
      if (kind === 'cbar') { put(m, 'top', (el.offsetTop + 8) + 'px'); put(m, 'left', (el.offsetLeft + el.offsetWidth) + 'px'); return; }
      if (kind === 'tbar') {
        var topOff = el.classList.contains('active') ? 2 : 0;
        put(m, 'top', (el.offsetTop + topOff) + 'px');
        put(m, 'left', (el.offsetLeft + el.offsetWidth) + 'px');
        return;
      }
      var k = AT[kind] || [0, 0];
      var extraTop = (kind === 'todo' && el.classList.contains('active')) ? 2 : 0;
      put(m, 'top', (el.offsetTop + k[0] + extraTop) + 'px'); put(m, 'left', (x0 + k[1]) + 'px');
      if (kind === 'bar') put(m, 'height', Math.max(0, el.offsetHeight - 8) + 'px');
    });
    /* The block's own text turns transparent only while its coloured copy exists. */
    Array.prototype.forEach.call(hs.querySelectorAll('.block.code'), function (el) {
      var on = !!shown[el.getAttribute('data-id')];
      if (on !== el.hasAttribute('data-hl')) { if (on) el.setAttribute('data-hl', ''); else el.removeAttribute('data-hl'); }
    });
  }
  A.placeMarks = place;

  function openIcons(b, btn) {
    if (S.iconMenu && S.iconMenu.id === b.id) { S.iconMenu = null; A.emit(); return; }
    var r = btn.getBoundingClientRect();
    S.menu = null;
    S.iconMenu = { id: b.id, top: Math.max(8, Math.min(r.bottom + 4, innerHeight - 180)), left: Math.max(8, Math.min(r.left, innerWidth - 176)) };
    A.emit();
  }

  A.Marks = function Marks(props) {
    var page = props.page;
    useLayoutEffect(function () { place(); });
    useEffect(function () {
      var hs = document.getElementById('blocks'), ro = null;
      if (hs && window.ResizeObserver) { ro = new ResizeObserver(function () { place(); }); ro.observe(hs); }
      window.addEventListener('resize', place);
      return function () { if (ro) ro.disconnect(); window.removeEventListener('resize', place); };
    }, []);
    var out = [], n = 0;
    page.blocks.forEach(function (b) {
      n = b.type === 'num' ? n + 1 : 0;
      if (b.type === 'bul') out.push(h`<span key=${b.id + ':dot'} class='dot' data-k='dot' data-for=${b.id} aria-hidden='true'></span>`);
      else if (b.type === 'num') out.push(h`<span key=${b.id + ':num'} class='num' data-k='num' data-for=${b.id} aria-hidden='true'>${n + '.'}</span>`);
      else if (b.type === 'quote') out.push(h`<span key=${b.id + ':bar'} class='quote-bar' data-k='bar' data-for=${b.id} aria-hidden='true'></span>`);
      else if (b.type === 'callout') {
        out.push(h`<button key=${b.id + ':bulb'} type='button' class='bulb' data-k='bulb' data-for=${b.id} title='Change icon' aria-label='Change callout icon'
          onMouseDown=${prevent} onClick=${function (e) { openIcons(b, e.currentTarget); }}>${A.iconSvg(b.icon)}</button>`);
      } else if (b.type === 'code') {
        if (b.lang && b.lang !== 'text') out.push(h`<${A.CodeHl} key=${b.id + ':hl'} b=${b} />`);
        out.push(h`<${A.CodeBar} key=${b.id + ':cbar'} page=${page} b=${b} />`);
      } else if (b.type === 'todo') {
        out.push(h`<input key=${b.id + ':todo'} type='checkbox' data-k='todo' data-for=${b.id} checked=${!!b.checked} aria-label=${'Done: ' + ((b.text || '').trim() || 'To-do')}
          onMouseDown=${function (e) { e.preventDefault(); }}
          onChange=${function (e) {
            b.checked = e.target.checked;
            if (b.checked && A.timer) A.timer.stopBlock(b);
            A.act.touch(page);
          }} />`);
        out.push(h`<${A.TodoTimer} key=${b.id + ':tbar'} page=${page} b=${b} />`);
      }
    });
    out.push(h`<${A.IconPicker} key='icon-picker' />`);
    return h`<div class='marks'>${out}</div>`;
  };
})();
