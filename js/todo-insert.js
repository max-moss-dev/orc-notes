window.App = window.App || {};
(function () {
  var A = App, originalInput = A.keys.onInput, originalParse = A.md.parse;
  function todoPrefix(text) {
    var match = /^(?:\+|(?:-\s*)?\[([ xX]?)\])[ \u00a0]/.exec(text || '');
    return match ? { type: 'todo', checked: /x/i.test(match[1] || ''), text: text.slice(match[0].length), len: match[0].length } : null;
  }
  A.md.parse = function (text) { return todoPrefix(text) || originalParse(text); };
  A.keys.onInput = function (event) {
    originalInput(event);
    if (event.target !== event.currentTarget || event.isComposing || (event.inputType && event.inputType !== 'insertText')) return;
    var row = A.sel.blockEl(), page = A.act.active();
    if (!row || !page) return;
    var block = page.blocks.find(function (item) { return item.id === row.getAttribute('data-id'); });
    if (!block || (block.type !== 'p' && block.type !== 'bul')) return;
    var parsed = todoPrefix(block.text);
    if (!parsed || A.dom.caretOffset(row) !== parsed.len) return;
    block.type = 'todo'; block.text = parsed.text; block.checked = parsed.checked; block.rev++;
    A.store.menu = null;
    A.store.focus = { id: block.id, pos: 'start' };
    A.act.touch(page);
  };
})();
