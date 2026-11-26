window.App = window.App || {};
(function () {
  var A = App;
  function link(value) {
    var text = String(value || '').trim();
    if (!/^(?:https?:\/\/|www\.|mailto:|tel:)/i.test(text) || /\s/.test(text)) return null;
    try {
      var url = new URL(/^www\./i.test(text) ? 'https://' + text : text);
      if (['http:','https:','mailto:','tel:'].indexOf(url.protocol) === -1) return null;
      return url.href;
    } catch (error) { return null; }
  }
  /* main.js defines pasteText on load; install the wrapper synchronously before clipboard events. */
  var original;
  Object.defineProperty(A, 'pasteText', {
    configurable: true,
    get: function () { return paste; },
    set: function (fn) { original = fn; }
  });
  function paste(element, text) {
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var urls = lines.map(link);
    var page = A.act.active(), id = element && element.getAttribute('data-id');
    var block = page && page.blocks.find(function (item) { return item.id === id; });
    if (!block || block.type === 'code' || A.isObj(block.type) || !urls.some(Boolean)) return original(element, text);
    var span = A.sel.span();
    if (span && !span.collapsed && span.a.id !== span.z.id) {
      A.sel.deleteSelection(function () { var row = A.sel.blockEl(); if (row) paste(row, text); });
      return;
    }
    try {
      var selection = getSelection();
      var start = span ? Math.min(span.a.off, block.text.length) : A.dom.caretOffset(element);
      var end = span ? Math.min(span.z.off, block.text.length) : start;
      var prefix = block.text.slice(0, start), suffix = block.text.slice(end);
      var parent = block.parentId || '', inserted = [];
      lines.forEach(function (line, i) {
        var parsed = !urls[i] && A.md.parse(line);
        var pid = urls[i] && A.productive && A.productive.taskId ? A.productive.taskId(urls[i]) : null;
        var next = pid ? A.blk('todo', 'Loading Productive task…') : urls[i] ? A.blk('link', urls[i] + '\n') : parsed ? A.blk(parsed.type, parsed.text, parsed.checked) : A.blk('p', line);
        if (pid) next.productive = { id: pid, status: 'Loading…', url: urls[i] };
        if (parent) next.parentId = parent;
        inserted.push(next);
      });
      var at = A.tree.end(page, block.id);
      var hasChildren = A.tree.descendants(page, block.id).length > 0;
      if (prefix || hasChildren) {
        block.text = prefix; block.rev = (block.rev || 0) + 1;
      } else {
        var first = inserted.shift();
        if (block.type === 'todo' && A.timer) A.timer.stopBlock(block);
        block.type = first.type; block.text = first.text; block.checked = first.checked;
        if (first.productive) block.productive = first.productive;
        block.rev = (block.rev || 0) + 1;
      }
      var focus = inserted.length ? inserted[inserted.length - 1] : block;
      if (suffix) {
        var tail = A.blk('p', suffix); if (parent) tail.parentId = parent;
        inserted.push(tail); focus = tail;
      }
      page.blocks.splice.apply(page.blocks, [at, 0].concat(inserted));
      A.store.menu = null;
      A.store.focus = {id:focus.id,pos:suffix ? 'start' : 'end'};
      if (selection) selection.removeAllRanges();
      A.act.touch(page);
      page.blocks.forEach(function (b) { if (b.productive && b.productive.status === 'Loading…') A.productive.attach(page, b).catch(function () {}); });
    } catch (error) { A.setStatus('Could not paste links: ' + error.message, true); }
  }
})();
