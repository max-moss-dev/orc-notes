window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect;
  /* Offset of each mark kind: [top from the line's top, left from the page text's left edge]. */
  var AT = { dot: [9, 7], todo: [4, 1], num: [0, 0], bar: [2, 2], bulb: [11, 11] };

  /* Checkboxes, bullet dots, list numbers, quote bars and callout icons sit here, outside the editable surface, level with their lines. */
  function place() {
    var box = document.querySelector('.marks'), hs = document.getElementById('blocks');
    if (!box || !hs) return;
    var x0 = hs.offsetLeft;
    Array.prototype.forEach.call(box.children, function (m) {
      var el = A.dom.byId(m.getAttribute('data-for'));
      var vis = el ? '' : 'hidden';
      if (m.style.visibility !== vis) m.style.visibility = vis;
      if (!el) return;
      var kind = m.getAttribute('data-k'), k = AT[kind] || [0, 0];
      var t = (el.offsetTop + k[0]) + 'px', l = (x0 + k[1]) + 'px';
      if (m.style.top !== t) m.style.top = t;
      if (m.style.left !== l) m.style.left = l;
      if (kind === 'bar') {
        var hh = Math.max(0, el.offsetHeight - 4) + 'px';
        if (m.style.height !== hh) m.style.height = hh;
      }
    });
  }
  A.placeMarks = place;

  function bulb() {
    return h`<svg viewBox='0 0 24 24'><path d='M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.2.8 2V16h6v-.4c0-.8.2-1.5.8-2A6 6 0 0 0 12 3z'/></svg>`;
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
      else if (b.type === 'callout') out.push(h`<span key=${b.id + ':bulb'} class='bulb' data-k='bulb' data-for=${b.id} aria-hidden='true'>${bulb()}</span>`);
      else if (b.type === 'todo') {
        out.push(h`<input key=${b.id + ':todo'} type='checkbox' data-k='todo' data-for=${b.id} checked=${!!b.checked} aria-label=${'Done: ' + ((b.text || '').trim() || 'To-do')}
          onMouseDown=${function (e) { e.preventDefault(); }}
          onChange=${function (e) { b.checked = e.target.checked; A.act.touch(page); }} />`);
      }
    });
    return h`<div class='marks'>${out}</div>`;
  };
})();
