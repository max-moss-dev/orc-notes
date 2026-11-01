window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var h = window.OrcUI.html;
  var KEYS = { p: 'text paragraph plain', h1: 'heading 1 h1 title', h2: 'heading 2 h2 subheading', todo: 'to-do todo task checkbox check', bul: 'bulleted list bullet ul', img: 'image img picture photo' };

  function match(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return A.TYPES;
    return A.TYPES.filter(function (t) {
      return (' ' + t.label.toLowerCase() + ' ' + (KEYS[t.type] || '')).indexOf(' ' + q) !== -1;
    });
  }

  /* plain: opened from the + button, so the line's whole text is the filter (no leading slash needed). */
  A.menu = {
    items: function () { return S.menu ? match(S.menu.query) : []; },
    open: function (id, el, q, plain) {
      q = q || '';
      if (!match(q).length) { A.menu.close(); return; }
      if (S.menu && S.menu.id === id) {
        if (S.menu.query !== q) { S.menu.query = q; S.menu.index = 0; A.emit(); }
        return;
      }
      var r = el.getBoundingClientRect();
      S.menu = { id: id, query: q, index: 0, plain: !!plain, top: Math.min(r.bottom + 4, innerHeight - 280), left: Math.max(8, Math.min(r.left, innerWidth - 228)) };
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
      b.text = ''; b.type = type; b.rev++;
      if (type !== 'todo') b.checked = false;
      if (type === 'img') b.src = '';
      A.act.touch(p);
      A.act.focus(b.id, 'start');
    }
  };

  A.SlashMenu = function SlashMenu() {
    var m = S.menu;
    if (!m) return null;
    var items = match(m.query);
    if (!items.length) return null;
    return h`<div class='menu' role='menu' style=${{ top: m.top + 'px', left: m.left + 'px' }}>
      ${items.map(function (t, k) {
        return h`<button key=${t.type} type='button' role='menuitem' class=${k === m.index ? 'on' : ''}
          onMouseDown=${function (e) { e.preventDefault(); }}
          onMouseEnter=${function () { if (S.menu && S.menu.index !== k) { S.menu.index = k; A.emit(); } }}
          onClick=${function () { A.menu.choose(t.type); }}>${t.label}</button>`;
      })}
      <div class='hint'>${m.plain ? 'Type to filter · ' : ''}Enter to choose · Esc to close</div>
    </div>`;
  };
})();
