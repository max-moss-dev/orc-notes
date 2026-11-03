window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  A.componentKeys = [
    { code: 'KeyT', key: 'T', type: 'p', label: 'Text' },
    { code: 'Digit1', key: '1', type: 'h1', label: 'Heading 1' },
    { code: 'Digit2', key: '2', type: 'h2', label: 'Heading 2' },
    { code: 'Digit3', key: '3', type: 'h3', label: 'Heading 3' },
    { code: 'KeyD', key: 'D', type: 'todo', label: 'To-do' },
    { code: 'KeyB', key: 'B', type: 'bul', label: 'Bulleted list' },
    { code: 'KeyN', key: 'N', type: 'num', label: 'Numbered list' },
    { code: 'KeyQ', key: 'Q', type: 'quote', label: 'Quote' },
    { code: 'KeyA', key: 'A', type: 'callout', label: 'Callout' },
    { code: 'KeyC', key: 'C', type: 'code', label: 'Code' },
    { code: 'KeyG', key: 'G', type: 'table', label: 'Table' },
    { code: 'KeyL', key: 'L', type: 'hr', label: 'Divider' },
    { code: 'KeyI', key: 'I', type: 'img', label: 'Image' }
  ];
  function context(event) {
    var target = event.target, host = document.getElementById('blocks');
    if (!host || !target || !host.contains(target)) return null;
    if (target.closest && target.closest('input, textarea, select, button')) return null;
    var page = A.act.active();
    if (!page) return null;
    var row = target.closest && target.closest('[data-id]');
    var span = A.sel.span();
    if (span && !span.collapsed) return null;
    var id = row ? row.getAttribute('data-id') : span && span.a.id;
    var block = page.blocks.find(function (item) { return item.id === id; });
    return block ? { page: page, block: block } : null;
  }
  function blankAfter(c) {
    if (c.block.type === 'p' && !c.block.text) return c.block;
    return A.act.insert(c.page, c.page.blocks.indexOf(c.block) + 1, A.blk('p', ''));
  }
  function dropdown(c) {
    if (S.menu) { A.menu.close(); return; }
    var block = c.block;
    if (A.isObj(block.type)) block = blankAfter(c);
    A.act.focus(block.id, 'end');
    var row = A.dom.byId(block.id);
    if (row && !block.text && block.type === 'p') A.menu.open(block.id, row, '', true);
    else if (row) {
      var rect = row.getBoundingClientRect();
      A.menu.openCtx(block.id, rect.left, rect.bottom);
    } else {
      S.focus = { id: block.id, pos: 'start', then: function () {
        var element = A.dom.byId(block.id);
        if (element) A.menu.open(block.id, element, '', true);
      } };
      A.emit();
    }
  }
  function apply(c, type) {
    var block = c.block;
    if (A.isObj(type)) {
      block = blankAfter(c);
      S.menu = { id: block.id, query: '', index: 0, plain: true };
      A.menu.choose(type);
      return;
    }
    if (A.isObj(block.type)) block = blankAfter(c);
    var row = A.dom.byId(block.id), offset = row ? A.dom.caretOffset(row) : 0;
    if (block.type === 'todo' && type !== 'todo') A.timer.stopBlock(block);
    if (block.type !== type) {
      block.type = type;
      if (type !== 'todo') block.checked = false;
      block.rev = (block.rev || 0) + 1;
      S.menu = null; S.iconMenu = null;
      S.focus = { id: block.id, pos: offset };
      A.act.touch(c.page);
    } else A.act.focus(block.id, offset);
  }
  document.addEventListener('keydown', function (event) {
    if (!S.loaded || event.isComposing || event.repeat || event.shiftKey) return;
    var menuKey = (event.metaKey || event.ctrlKey) && !event.altKey && (event.code === 'KeyK' || event.key.toLowerCase() === 'k');
    var item = event.altKey && !event.metaKey && !event.ctrlKey ? A.componentKeys.find(function (entry) { return entry.code === event.code; }) : null;
    if (!menuKey && !item) return;
    var c = context(event);
    if (!c) return;
    event.preventDefault(); event.stopImmediatePropagation();
    try { if (menuKey) dropdown(c); else apply(c, item.type); }
    catch (error) { A.setStatus('Could not change component: ' + error.message, true); }
  }, true);
})();
