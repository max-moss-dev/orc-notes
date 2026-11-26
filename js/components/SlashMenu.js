window.App = window.App || {};
(function () {
  var A = App, S = A.store, U = window.OrcUI, h = U.html;
  var KEYS = {
    p: 'text paragraph plain', h1: 'heading 1 h1 title', h2: 'heading 2 h2 subheading', h3: 'heading 3 h3 subheading',
    todo: 'to-do todo task checkbox check', bul: 'bulleted list bullet ul', num: 'numbered list number ordered ol',
    quote: 'quote blockquote citation', callout: 'callout note tip info highlight', code: 'code snippet pre monospace',
    table: 'table grid rows columns', hr: 'divider line separator hr rule', img: 'image img picture photo'
  };
  function match(q) {
    q = (q || '').trim().toLowerCase();
    return !q ? A.TYPES : A.TYPES.filter(function (t) {
      return (' ' + t.label.toLowerCase() + ' ' + (KEYS[t.type] || '')).indexOf(' ' + q) !== -1;
    });
  }
  function textTypes() { return A.TYPES.filter(function (t) { return !A.isObj(t.type); }); }
  function listFor(m) { return !m ? [] : m.ctx ? textTypes() : match(m.query); }
  function firstCell(id) {
    return function () { var el = A.dom.byId(id), c = el && el.querySelector('input'); if (c) c.focus(); };
  }
  A.menu = {
    items: function () { return listFor(S.menu); },
    open: function (id, el, q, plain) {
      q = q || '';
      if (!match(q).length) { A.menu.close(); return; }
      if (S.menu && S.menu.id === id && !S.menu.ctx) {
        if (S.menu.query !== q) { S.menu.query = q; S.menu.index = 0; A.emit(); }
        return;
      }
      S.menu = { id: id, query: q, index: 0, plain: !!plain };
      A.emit();
    },
    openCtx: function (id, x, y) {
      var p = A.act.active(), b = p.blocks.find(function (k) { return k.id === id; });
      if (!b || A.isObj(b.type)) return;
      var k = textTypes().findIndex(function (t) { return t.type === b.type; });
      S.menu = { id: id, query: '', index: Math.max(0, k), plain: false, ctx: true, cur: b.type, x: x, y: y };
      A.emit();
    },
    close: function () { if (S.menu) { S.menu = null; A.emit(); } },
    move: function (d) {
      var n = A.menu.items().length;
      if (!n) return;
      S.menu.index = (S.menu.index + d + n) % n;
      A.emit();
    },
    choose: function (type) {
      var m = S.menu, p = A.act.active();
      S.menu = null;
      var b = m && p.blocks.find(function (x) { return x.id === m.id; });
      if (!b) { A.emit(); return; }
      if (m.ctx) {
        if (b.type !== type) {
          b.type = type;
          if (type !== 'todo') b.checked = false;
          b.rev++;
          A.act.touch(p);
        }
        A.act.focus(b.id, 'end');
        return;
      }
      var i = p.blocks.indexOf(b);
      b.text = ''; b.type = type; b.checked = false; b.rev++;
      if (type === 'img') b.src = '';
      if (type === 'table') b.rows = A.newRows();
      if (type === 'hr') {
        var nb = A.blk('p', '');
        p.blocks.splice(i + 1, 0, nb);
        S.focus = { id: nb.id, pos: 'start' };
        A.act.touch(p);
        return;
      }
      if (type === 'table') {
        if (i === p.blocks.length - 1) p.blocks.push(A.blk('p', ''));
        S.focus = { id: b.id, then: firstCell(b.id) };
        A.act.touch(p);
        return;
      }
      A.act.touch(p);
      A.act.focus(b.id, 'start');
    }
  };
  function put(el, key, value) { if (el.style[key] !== value) el.style[key] = value; }
  function place(el, m) {
    if (!el || !m) return;
    var anchor = A.dom.byId(m.id);
    if (!anchor) { A.menu.close(); return; }
    var r = anchor.getBoundingClientRect(), pad = 8, gap = 6;
    var topEdge = r.top, bottomEdge = r.bottom, leftEdge = r.left;
    if (m.ctx) { topEdge = bottomEdge = m.y; leftEdge = m.x; }
    var main = anchor.closest('main'), bounds = main && main.getBoundingClientRect();
    if (!m.ctx && (r.bottom <= Math.max(pad, bounds ? bounds.top : pad) || r.top >= Math.min(innerHeight - pad, bounds ? bounds.bottom : innerHeight - pad))) {
      A.menu.close(); return;
    }
    var cs = getComputedStyle(el);
    var natural = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    Array.prototype.forEach.call(el.children, function (child) { natural += child.offsetHeight; });
    var desired = Math.min(352, natural);
    var below = Math.max(0, innerHeight - pad - bottomEdge - gap);
    var above = Math.max(0, topEdge - gap - pad);
    var down = below >= desired || below >= above;
    var available = down ? below : above;
    put(el, 'maxHeight', Math.max(0, Math.floor(Math.min(352, available))) + 'px');
    var height = el.getBoundingClientRect().height;
    var top = down ? bottomEdge + gap : topEdge - gap - height;
    var left = Math.max(pad, Math.min(leftEdge, innerWidth - pad - el.offsetWidth));
    put(el, 'top', Math.round(Math.max(pad, Math.min(top, innerHeight - pad - height))) + 'px');
    put(el, 'left', Math.round(left) + 'px');
    put(el, 'visibility', 'visible');
  }
  A.SlashMenu = function SlashMenu() {
    var ref = U.useRef(null), m = S.menu;
    var items = listFor(m);
    U.useLayoutEffect(function () {
      var el = ref.current;
      if (!el || !m) return;
      place(el, m);
      var on = el.querySelector('button.on');
      if (!on) return;
      if (on.offsetTop < el.scrollTop) el.scrollTop = on.offsetTop;
      else if (on.offsetTop + on.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = on.offsetTop + on.offsetHeight - el.clientHeight;
    });
    U.useEffect(function () {
      if (!m) return;
      var frame = null, observer = null;
      function schedule() {
        if (frame !== null) return;
        frame = requestAnimationFrame(function () {
          frame = null;
          if (S.menu === m) place(ref.current, m);
        });
      }
      window.addEventListener('resize', schedule);
      document.addEventListener('scroll', schedule, true);
      var anchor = A.dom.byId(m.id), blocks = document.getElementById('blocks');
      if (window.ResizeObserver) {
        observer = new ResizeObserver(schedule);
        if (anchor) observer.observe(anchor);
        if (blocks) observer.observe(blocks);
        if (ref.current) observer.observe(ref.current);
      }
      return function () {
        window.removeEventListener('resize', schedule);
        document.removeEventListener('scroll', schedule, true);
        if (observer) observer.disconnect();
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }, [m]);
    if (!m || !items.length) return null;
    return h`<div ref=${ref} class='menu' role='menu' aria-label=${m.ctx ? 'Turn into' : 'Insert block'}>
      ${m.ctx ? h`<div class='hint'>Turn into</div>` : null}
      ${items.map(function (t, k) {
        return h`<button key=${t.type} type='button' role='menuitem' class=${k === m.index ? 'on' : ''}
          onMouseDown=${function (e) { e.preventDefault(); }}
          onMouseEnter=${function () { if (S.menu && S.menu.index !== k) { S.menu.index = k; A.emit(); } }}
          onClick=${function () { A.menu.choose(t.type); }}>${t.label}${m.ctx && t.type === m.cur ? h`<span class='check' aria-hidden='true'>✓</span>` : null}</button>`;
      })}
      <div class='hint'>${m.plain ? 'Type to filter · ' : ''}Enter to choose · Esc to close</div>
    </div>`;
  };
})();
