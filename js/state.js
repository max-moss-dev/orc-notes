window.App = window.App || {};
(function () {
  var A = App, listeners = [], saveT = null, saveChain = Promise.resolve();
  var S = A.store = { pages: [], activeId: null, view: 'tasks', query: '', sideOpen: false, loaded: false, error: '', status: { text: '', bad: false }, focus: null, menu: null };
  A.TYPES = [
    { type: 'p', label: 'Text' }, { type: 'h1', label: 'Heading 1' }, { type: 'h2', label: 'Heading 2' }, { type: 'h3', label: 'Heading 3' },
    { type: 'todo', label: 'To-do list' }, { type: 'bul', label: 'Bulleted list' }, { type: 'num', label: 'Numbered list' },
    { type: 'quote', label: 'Quote' }, { type: 'callout', label: 'Callout' }, { type: 'code', label: 'Code' },
    { type: 'table', label: 'Table' }, { type: 'hr', label: 'Divider' }, { type: 'img', label: 'Image' }
  ];
  A.TEXT_TYPES = ['p', 'h1', 'h2', 'h3', 'todo', 'bul', 'num', 'quote', 'callout', 'code'];
  A.OBJ_TYPES = ['img', 'hr', 'table'];
  A.isObj = function (t) { return A.OBJ_TYPES.indexOf(t) !== -1; };
  A.newRows = function (r, c) {
    var out = [];
    for (var i = 0; i < (r || 3); i++) { var row = []; for (var j = 0; j < (c || 3); j++) row.push(''); out.push(row); }
    return out;
  };

  A.subscribe = function (f) { listeners.push(f); };
  A.unsubscribe = function (f) { listeners = listeners.filter(function (x) { return x !== f; }); };
  A.emit = function () { listeners.slice().forEach(function (f) { f(); }); };
  A.uid = function () { return 'b' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); };
  A.blk = function (type, text, checked, src, rows) {
    var b = { id: A.uid(), type: type, text: text || '', checked: !!checked, src: src || '', rev: 0 };
    if (type === 'table') b.rows = rows && rows.length ? rows : A.newRows();
    return b;
  };
  A.setStatus = function (text, bad) { S.status = { text: text, bad: !!bad }; A.emit(); };

  function doSave() {
    saveT = null;
    saveChain = saveChain.then(() => A.api.saveState({ pages: S.pages, activeId: S.activeId })).then(function () {
      A.setStatus('Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }).catch(function (e) { A.setStatus('Could not save: ' + e.message, true); });
    return saveChain;
  }
  A.save = function () { clearTimeout(saveT); saveT = setTimeout(doSave, 400); };
  A.flush = function () { if (saveT) { clearTimeout(saveT); doSave(); } };
  window.addEventListener('pagehide', A.flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') A.flush(); });

  function dropImage(src) {
    if (src) A.api.deleteImage(src).catch(function (e) { A.setStatus('Could not delete an image: ' + e.message, true); });
  }
  function seedPage() {
    return makePage('Welcome (example)', [A.blk('h1', 'Welcome to Notes'), A.blk('p', 'This is an example page. Edit it or delete it.'), A.blk('p', 'Type / on an empty line to change its type.'), A.blk('h2', 'Example list'), A.blk('todo', 'Write a first note', false), A.blk('todo', 'Try the to-do checkbox', true), A.blk('bul', 'Press Enter to add a block'), A.blk('bul', 'Press Backspace on an empty block to remove it')]);
  }
  function makePage(title, blocks) {
    return { id: A.uid(), title: title || '', updated: Date.now(), rev: 0, blocks: blocks && blocks.length ? blocks : [A.blk('p', '')] };
  }

  var act = A.act = {};
  act.find = function (id) { return S.pages.find(function (p) { return p.id === id; }) || null; };
  act.active = function () { return act.find(S.activeId) || S.pages[0]; };
  /* Every page change goes through here, so undo history (js/history.js) sees it. */
  act.touch = function (p) { p.updated = Date.now(); if (A.history) A.history.record(p); A.save(); A.emit(); };
  act.focus = function (id, pos) { S.focus = { id: id, pos: pos }; A.emit(); };
  act.showView = function (view) {
    S.view = view;
    S.sideOpen = false;
    S.menu = null;
    A.emit();
  };
  act.select = function (id) { S.activeId = id; act.showView('notes'); A.save(); };
  act.taskInbox = function () {
    var page = S.pages.find(function (p) { return p.taskInbox; })
      || S.pages.find(function (p) { return !p.productive && p.title.trim().toLowerCase() === 'inbox'; });
    if (!page) {
      page = makePage('Inbox');
      S.pages.push(page);
    }
    page.taskInbox = true;
    return page;
  };
  /* New pages go to the end of the list, just above the New page row. */
  act.newPage = function (title, blocks) {
    var p = makePage(title, blocks);
    S.pages.push(p); S.activeId = p.id; S.view = 'notes'; S.sideOpen = false; act.touch(p);
    return p;
  };
  act.deletePage = function (id) {
    var i = S.pages.findIndex(function (p) { return p.id === id; });
    if (i < 0) return;
    S.pages[i].blocks.forEach(function (b) { if (b.type === 'img') dropImage(b.src); });
    S.pages.splice(i, 1);
    if (!S.pages.length) S.pages.push(makePage('', null));
    if (!act.find(S.activeId)) S.activeId = S.pages[Math.min(i, S.pages.length - 1)].id;
    A.save(); A.emit();
  };
  act.insert = function (p, i, b) { p.blocks.splice(i, 0, b); act.touch(p); return b; };
  act.remove = function (p, i) {
    var b = p.blocks[i];
    if (!b) return;
    if (b.type === 'img') dropImage(b.src);
    p.blocks.splice(i, 1);
    if (!p.blocks.length) p.blocks.push(A.blk('p', ''));
    act.touch(p);
  };
  act.setImage = function (p, b, src) {
    if (b.src && b.src !== src) dropImage(b.src);
    b.type = 'img'; b.text = ''; b.src = src; act.touch(p);
  };
  act.insertImage = function (p, afterId, src) {
    var idx = p.blocks.findIndex(function (x) { return x.id === afterId; });
    if (idx < 0) idx = p.blocks.length - 1;
    var nb = A.blk('img', '', false, src);
    p.blocks.splice(idx + 1, 0, nb);
    if (idx + 2 >= p.blocks.length) p.blocks.push(A.blk('p', ''));
    act.touch(p);
    return nb;
  };

  A.init = function () {
    S.error = ''; S.loaded = false; A.emit();
    return A.api.loadState().then(function (d) {
      if (d.exists && d.pages.length) { S.pages = d.pages; S.activeId = d.activeId; return null; }
      return A.migrate.fromLocal().then(function (m) {
        if (m) { S.pages = m.pages; S.activeId = m.activeId; } else { S.pages = [seedPage()]; S.activeId = S.pages[0].id; }
        return doSave();
      });
    }).then(function () {
      if (!act.find(S.activeId)) S.activeId = S.pages[0].id;
      S.loaded = true; A.emit();
    }).catch(function (e) { S.error = e.message; A.emit(); });
  };
})();
