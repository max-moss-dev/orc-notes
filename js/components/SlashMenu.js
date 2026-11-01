window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useRef = U.useRef, useLayoutEffect = U.useLayoutEffect;
  var KEYS = {
    p: 'text paragraph plain', h1: 'heading 1 h1 title', h2: 'heading 2 h2 subheading', h3: 'heading 3 h3 subheading',
    todo: 'to-do todo task checkbox check', bul: 'bulleted list bullet ul', num: 'numbered list number ordered ol',
    quote: 'quote blockquote citation', callout: 'callout note tip info highlight', code: 'code snippet pre monospace',
    table: 'table grid rows columns', hr: 'divider line separator hr rule', img: 'image img picture photo'
  };

  function match(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return A.TYPES;
    return A.TYPES.filter(function (t) {
      return (' ' + t.label.toLowerCase() + ' ' + (KEYS[t.type] || '')).indexOf(' ' + q) !== -1;
    });
  }
  function textTypes() { return A.TYPES.filter(function (t) { return !A.isObj(t.type); }); }
  /* ctx: opened by right-click, lists the types a text line can turn into. */
  function listFor(m) {
    if (!m) return [];
    return m.ctx ? textTypes() : match(m.query);
  }
  function firstCell(id) {
    return function () { var el = A.dom.byId(id), c = el && el.querySelector('input'); if (c) c.focus(); };
  }

  /* plain: opened from the + button, so the line's whole text is the filter (no leading slash needed). */
  A.menu = {
    items: function () { return listFor(S.menu); },
    open: function (id, el, q, plain) {
      q = q || '';
      if (!match(q).length) { A.menu.close(); return; }
      if (S.menu && S.menu.id === id && !S.menu.ctx) {
        if (S.menu.query !== q) { S.menu.query = q; S.menu.index = 0; A.emit(); }
        return;
      }
      var r = el.getBoundingClientRect();
      S.menu = { id: id, query: q, index: 0, plain: !!plain, top: Math.max(8, Math.min(r.bottom + 4, innerHeight - 360)), left: Math.max(8, Math.min(r.left, innerWidth - 228)) };
      A.emit();
    },
    openCtx: function (id, x, y) {
      var p = A.act.active();
      var b = p.blocks.find(function (k) { return k.id === id; });
      if (!b || A.isObj(b.type)) return;
      var k = textTypes().findIndex(function (t) { return t.type === b.type; });
      S.menu = { id: id, query: '', index: Math.max(0, k), plain: false, ctx: true, cur: b.type, top: Math.max(8, Math.min(y, innerHeight - 360)), left: Math.max(8, Math.min(x, innerWidth - 228)) };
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

  A.SlashMenu = function SlashMenu() {
    var ref = useRef(null);
    /* Keeps the highlighted item visible when arrows move past the menu's scroll edge. */
    useLayoutEffect(function () {
      var on = ref.current && ref.current.querySelector('button.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    });
    var m = S.menu;
    if (!m) return null;
    var items = listFor(m);
    if (!items.length) return null;
    return h`<div ref=${ref} class='menu' role='menu' style=${{ top: m.top + 'px', left: m.left + 'px' }}>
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
