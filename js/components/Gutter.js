window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useState = U.useState, useEffect = U.useEffect, useLayoutEffect = U.useLayoutEffect, useRef = U.useRef;
  function rowAt(y) {
    var hs = document.getElementById('blocks'); if (!hs) return null;
    var box = hs.getBoundingClientRect(); if (y < box.top || y > box.bottom + 8) return null;
    var rows = hs.children, last = null;
    for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (!r.hasAttribute('data-id')) continue; last = r; if (r.getBoundingClientRect().bottom >= y) return r.getAttribute('data-id'); }
    return last ? last.getAttribute('data-id') : null;
  }
  function rowOf(e) { var t = e.target, el = t && t.nodeType === 1 && t.closest ? t.closest('[data-id]') : null, hs = document.getElementById('blocks'); return el && hs && el.parentNode === hs ? el.getAttribute('data-id') : rowAt(e.clientY); }
  function onToolbar(e) { var t = e.target; return !!(t && t.nodeType === 1 && t.closest && t.closest('.gutter')); }
  function addAfter(page, id) {
    var i = page.blocks.findIndex(function (x) { return x.id === id; }); if (i < 0) return;
    var b = page.blocks[i], target = b.type === 'p' && !b.text ? b : A.blk('p', '');
    S.menuOff = null; S.focus = { id: target.id, pos: 'start', then: function () { var el = A.dom.byId(target.id); if (el) A.menu.open(target.id, el, '', true); } };
    if (target === b) A.emit(); else A.act.insert(page, i + 1, target);
  }
  function place(box, id) {
    var el = id ? A.dom.byId(id) : null, hs = document.getElementById('blocks'); if (!box || !el || !hs) return;
    var cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 15) * 1.5, c;
    if (el.classList.contains('hr-wrap')) c = el.offsetHeight / 2; else if (el.hasAttribute('tabindex')) c = 14; else c = (parseFloat(cs.paddingTop) || 0) + lh / 2;
    var t = Math.round(el.offsetTop + c - 11) + 'px', l = (hs.offsetLeft - box.offsetWidth) + 'px';
    if (box.style.top !== t) box.style.top = t; if (box.style.left !== l) box.style.left = l;
  }
  function icon(kind) {
    if (kind === 'grip') return h`<svg viewBox='0 0 24 24' aria-hidden='true' class='fill'><circle cx='9' cy='6' r='1.6'/><circle cx='15' cy='6' r='1.6'/><circle cx='9' cy='12' r='1.6'/><circle cx='15' cy='12' r='1.6'/><circle cx='9' cy='18' r='1.6'/><circle cx='15' cy='18' r='1.6'/></svg>`;
    if (kind === 'del') return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'/></svg>`;
    if (kind === 'play') return h`<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4.5 2.75a.75.75 0 0 1 1.14-.64l8 5.25a.75.75 0 0 1 0 1.28l-8 5.25A.75.75 0 0 1 4.5 13.25z'/></svg>`;
    if (kind === 'stop') return h`<svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg>`;
    return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 5v14M5 12h14'/></svg>`;
  }
  function noFocus(e) { e.preventDefault(); }
  A.Gutter = function Gutter(props) {
    var page = props.page, st = useState(null), id = st[0], setId = st[1], as = useState(null), armed = as[0], setArmed = as[1], ref = useRef(null), timer = useRef(null);
    function disarm() { clearTimeout(timer.current); setArmed(null); }
    useEffect(function () { setId(null); disarm(); }, [page.id]);
    useEffect(function () { if (armed && armed !== id) disarm(); }, [id]);
    useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
    useEffect(function () {
      var pg = ref.current && ref.current.parentNode; if (!pg) return;
      var hostEl = (pg.closest && pg.closest('main')) || pg;
      function move(e) { if (!A.drag.active && !onToolbar(e)) setId(rowOf(e)); }
      function leave() { if (!A.drag.active) setId(null); }
      function key(e) { if (e.target && e.target.closest && e.target.closest('#blocks')) setId(null); }
      hostEl.addEventListener('mousemove', move); hostEl.addEventListener('mouseleave', leave); hostEl.addEventListener('keydown', key);
      return function () { hostEl.removeEventListener('mousemove', move); hostEl.removeEventListener('mouseleave', leave); hostEl.removeEventListener('keydown', key); };
    }, []);
    useLayoutEffect(function () { place(ref.current, id); });
    var b = id ? page.blocks.find(function (x) { return x.id === id; }) : null, on = !!b, del = on && armed === b.id;
    function onDel() {
      if (!b) return;
      if (armed !== b.id) { clearTimeout(timer.current); setArmed(b.id); timer.current = setTimeout(function () { setArmed(null); }, 3000); return; }
      disarm(); var i = page.blocks.indexOf(b); if (i < 0) return; setId(null); A.act.remove(page, i); A.setStatus('Block deleted. Cmd+Z brings it back.');
    }
    function onGrip(e) {
      if (!b) return; var bid = b.id, obj = A.isObj(b.type), box = ref.current;
      A.drag.start(e, page, bid, function () { if (obj) { A.act.focus(bid); return; } var r = box ? box.getBoundingClientRect() : { left: 8, bottom: 8 }; A.menu.openCtx(bid, r.left, r.bottom + 4); });
    }
    var timerTitle = b && b.startedAt ? 'Stop timer' : 'Start timer';
    return [h`<div key='bar' ref=${ref} class=${'gutter' + (on ? ' on' : '')}>
      <button type='button' class=${'g-btn g-del' + (del ? ' armed' : '')} tabindex='-1' title=${del ? 'Click again to delete' : 'Delete block'} aria-label=${del ? 'Confirm delete block' : 'Delete block'} onMouseDown=${noFocus} onClick=${onDel}>${icon('del')}</button>
      <button type='button' class='g-btn' tabindex='-1' title='Add a block below' aria-label='Add a block below' onMouseDown=${noFocus} onClick=${function () { if (b) addAfter(page, b.id); }}>${icon('add')}</button>
      <button type='button' class='g-btn g-grip' tabindex='-1' title='Drag to move. Click to change type.' aria-label='Move block' onMouseDown=${onGrip}>${icon('grip')}</button>
      ${b && b.type === 'todo' ? h`<button type='button' class=${'g-btn g-timer' + (b.startedAt ? ' running' : '')} title=${timerTitle} aria-label=${timerTitle + ': ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${noFocus} onClick=${function () { A.timer.toggle(page, b); }}>${icon(b.startedAt ? 'stop' : 'play')}</button>` : null}
    </div>`, h`<div key='line' class='drop-line' aria-hidden='true'></div>`];
  };
})();