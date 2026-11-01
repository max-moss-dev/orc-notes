window.App = window.App || {};
(function () {
  var A = App, S = A.store;

  function page(args) {
    var p = args.pageId ? A.act.find(args.pageId) : A.act.active();
    if (!p) throw new Error('Page not found: ' + args.pageId);
    return p;
  }
  function blockOf(p, id) {
    var b = p.blocks.find(function (x) { return x.id === id; });
    if (!b) throw new Error('Block not found: ' + id);
    return b;
  }
  function makeBlocks(list) {
    if (!Array.isArray(list) || !list.length) throw new Error('blocks must be a non-empty array');
    return list.map(function (x) {
      var type = x.type || 'p';
      if (A.TEXT_TYPES.indexOf(type) === -1) throw new Error('Unsupported block type: ' + type + ' (use p, h1, h2, todo, bul)');
      return A.blk(type, String(x.text == null ? '' : x.text), type === 'todo' && x.checked);
    });
  }
  function view(b) {
    return b.type === 'img' ? { id: b.id, type: 'img', image: b.src ? A.api.imageUrl(b.src) : '' }
      : { id: b.id, type: b.type, text: b.text, checked: b.type === 'todo' ? !!b.checked : undefined };
  }
  function summary(p) {
    return { id: p.id, title: p.title || 'Untitled', blocks: p.blocks.length, updated: new Date(p.updated).toISOString() };
  }

  var tools = {
    listPages: function () { return { activeId: S.activeId, pages: S.pages.map(summary) }; },
    searchNotes: function (a) {
      var q = String(a.query || '').trim().toLowerCase();
      if (!q) throw new Error('query is required');
      var out = [];
      S.pages.forEach(function (p) {
        var hits = p.blocks.filter(function (b) { return (b.text || '').toLowerCase().indexOf(q) !== -1; }).slice(0, 5).map(view);
        if (hits.length || p.title.toLowerCase().indexOf(q) !== -1) out.push({ page: summary(p), blocks: hits });
      });
      return { results: out.slice(0, 20) };
    },
    getPage: function (a) { var p = page(a); return { id: p.id, title: p.title, blocks: p.blocks.map(view) }; },
    openPage: function (a) { var p = page(a); A.act.select(p.id); return summary(p); },
    createPage: function (a) {
      var p = A.act.newPage(String(a.title || ''), a.blocks ? makeBlocks(a.blocks) : null);
      return { id: p.id, blockIds: p.blocks.map(function (b) { return b.id; }) };
    },
    renamePage: function (a) {
      var p = page(a);
      p.title = String(a.title || ''); p.rev = (p.rev || 0) + 1;
      A.act.touch(p);
      return summary(p);
    },
    addBlocks: function (a) {
      var p = page(a), nbs = makeBlocks(a.blocks);
      var at = p.blocks.length;
      if (a.afterBlockId) at = p.blocks.indexOf(blockOf(p, a.afterBlockId)) + 1;
      else if (p.blocks.length === 1 && p.blocks[0].type === 'p' && !p.blocks[0].text) at = 0, p.blocks.pop();
      p.blocks.splice.apply(p.blocks, [at, 0].concat(nbs));
      A.act.touch(p);
      return { blockIds: nbs.map(function (b) { return b.id; }) };
    },
    updateBlock: function (a) {
      var p = page(a), b = blockOf(p, a.blockId);
      if (b.type === 'img') throw new Error('Image blocks cannot be edited; delete and add a new one');
      if (a.type != null) {
        if (A.TEXT_TYPES.indexOf(a.type) === -1) throw new Error('Unsupported block type: ' + a.type);
        b.type = a.type;
      }
      if (a.text != null) b.text = String(a.text);
      if (a.checked != null) b.checked = !!a.checked;
      b.rev = (b.rev || 0) + 1;
      A.act.touch(p);
      return view(b);
    },
    moveBlock: function (a) {
      var p = page(a), b = blockOf(p, a.blockId), to = Number(a.index);
      if (!isFinite(to)) throw new Error('index must be a number (0 is the top of the page)');
      to = Math.max(0, Math.min(Math.floor(to), p.blocks.length - 1));
      A.drag.moveTo(p, p.blocks.indexOf(b), to);
      return { ok: true, index: p.blocks.indexOf(b) };
    },
    deleteBlock: function (a) {
      var p = page(a), b = blockOf(p, a.blockId);
      A.act.remove(p, p.blocks.indexOf(b));
      return { ok: true, blocks: p.blocks.length };
    },
    addImage: function (a) {
      var p = page(a);
      if (!a.url && !a.base64) throw new Error('Give a url or base64');
      return A.api.importImage(a.url ? { url: a.url } : { base64: a.base64 }).then(function (id) {
        var nb = A.act.insertImage(p, a.afterBlockId || p.blocks[p.blocks.length - 1].id, id);
        return { blockId: nb.id, image: A.api.imageUrl(id) };
      });
    },
    deletePage: function (a) {
      var p = page(a);
      if (a.confirm !== true) throw new Error('Pass confirm: true after the user asked to delete this page');
      A.act.deletePage(p.id);
      return { ok: true, remaining: S.pages.length };
    }
  };

  A.registerTools = function () {
    if (!window.orc || !window.orc.tools || !window.orc.tools.register) return;
    Object.keys(tools).forEach(function (name) {
      window.orc.tools.register(name, function (args) {
        return Promise.resolve().then(function () { return tools[name](args || {}); })
          .catch(function (e) { return { error: e.message }; });
      });
    });
  };
})();
