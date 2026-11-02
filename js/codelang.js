window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  /* Typing a fence with a language and a space (three backticks, python, space) starts a code block in that language. The plain three-backtick shortcut stays in js/keys.js. */
  var FENCE = new RegExp(A.hl.E('^¦¦¦([a-zA-Z0-9+#]+)[ ~u00a0]$'));
  var orig = A.keys.onInput;
  A.keys.onInput = function (e) {
    orig(e);
    if (e.target !== e.currentTarget || (e.inputType && e.inputType !== 'insertText')) return;
    var el = A.sel.blockEl();
    if (!el) return;
    var p = A.act.active(), id = el.getAttribute('data-id');
    var b = p.blocks.find(function (x) { return x.id === id; });
    var m = b && b.type === 'p' ? FENCE.exec(b.text) : null;
    if (!m || A.dom.caretOffset(el) !== b.text.length) return;
    b.type = 'code'; b.text = ''; b.checked = false; b.lang = A.hl.normalize(m[1]) || 'text'; b.rev++;
    A.menu.close();
    S.focus = { id: b.id, pos: 'start' };
    A.act.touch(p);
  };

  function find(a) {
    var p = a.pageId ? A.act.find(a.pageId) : A.act.active();
    if (!p) throw new Error('Page not found: ' + a.pageId);
    var b = p.blocks.find(function (x) { return x.id === a.blockId; });
    if (!b) throw new Error('Block not found: ' + a.blockId);
    return { p: p, b: b };
  }
  function run(name, fn) {
    window.orc.tools.register(name, function (args) {
      return Promise.resolve().then(function () { return fn(args || {}); }).catch(function (e) { return { error: e.message }; });
    });
  }
  var reg = A.registerTools;
  A.registerTools = function () {
    reg();
    if (!window.orc || !window.orc.tools || !window.orc.tools.register) return;
    run('setCodeLanguage', function (a) {
      var r = find(a), l = A.hl.normalize(a.lang);
      if (r.b.type !== 'code') throw new Error('That block is not a code block');
      if (!l) throw new Error('Unknown language. Use: ' + A.hl.LANGS.map(function (x) { return x.k; }).join(', '));
      r.b.lang = l;
      A.act.touch(r.p);
      return { ok: true, blockId: r.b.id, lang: l };
    });
    run('setCalloutIcon', function (a) {
      var r = find(a), ok = A.ICONS.some(function (i) { return i.k === a.icon; });
      if (r.b.type !== 'callout') throw new Error('That block is not a callout');
      if (!ok) throw new Error('Unknown icon. Use: ' + A.ICONS.map(function (i) { return i.k; }).join(', '));
      r.b.icon = a.icon;
      A.act.touch(r.p);
      return { ok: true, blockId: r.b.id, icon: a.icon };
    });
  };
})();
