window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useRef = U.useRef, useLayoutEffect = U.useLayoutEffect;
  var PH = { p: 'Type text, or / to insert a block', h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3', todo: 'To-do', bul: 'List item', num: 'List item', quote: 'Quote · Enter twice to leave', callout: 'Callout · Enter twice to leave', code: 'Code · Cmd+Enter to leave' };

  /* One line of the page: a plain text element directly inside #blocks. Bullets, numbers, checkboxes, quote bars and callout icons live in Marks, outside the editable surface. Text is written by A.dom.fill, which keeps the closing <br> for empty lines. */
  A.Block = function Block(props) {
    var page = props.page, b = props.b;
    var ref = useRef(null);
    useLayoutEffect(function () { if (ref.current) A.dom.fill(ref.current, b.text); }, [b.rev]);
    var M = A.store.menu;
    var filtering = !!(M && M.plain && M.id === b.id);
    var solo = b.type === 'p' && (page.blocks.length === 1 || filtering);
    var active = b.type === 'todo' && !!b.startedAt;
    var cls = 'block ' + b.type + (b.type === 'todo' && b.checked ? ' done' : '') + (active ? ' active' : '') + (b.text ? '' : ' empty') + (solo ? ' show' : '') + (b.type === 'todo' && b.todoIcon ? ' has-icon' : '');
    var ph = filtering ? 'Type to filter…' : (PH[b.type] || '');
    return h`<div ref=${ref} class=${cls} contenteditable='true' spellcheck=${b.type === 'code' ? 'false' : 'true'} data-id=${b.id} data-ph=${ph} data-meta=${A.rowMeta ? A.rowMeta(b) : null} data-meta-link=${b.productive ? '1' : null} data-late=${A.rowLate && A.rowLate(b) ? '1' : null}></div>`;
  };
})();
