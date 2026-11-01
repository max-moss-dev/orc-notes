window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useRef = U.useRef, useLayoutEffect = U.useLayoutEffect;
  var PH = { p: 'Type text, or / to insert a block', h1: 'Heading', h2: 'Heading', todo: 'To-do', bul: 'List item' };

  /* Writes the saved text into the element only when it differs, so the node holding the caret is never replaced. An empty block holds a single <br>. */
  function sync(el, text) {
    var kids = el.childNodes;
    if (!text) {
      if (kids.length === 1 && kids[0].nodeName === 'BR') return;
      el.textContent = '';
      el.appendChild(document.createElement('br'));
      return;
    }
    if (el.textContent === text && !el.querySelector('br')) return;
    el.textContent = text;
  }

  /* One line of the page: a plain text element directly inside #blocks. Bullets are a CSS background; checkboxes live in Marks, outside the editable surface. */
  A.Block = function Block(props) {
    var page = props.page, b = props.b;
    var ref = useRef(null);
    useLayoutEffect(function () { if (ref.current) sync(ref.current, b.text); }, [b.rev]);
    var M = A.store.menu;
    var filtering = !!(M && M.plain && M.id === b.id);
    var solo = b.type === 'p' && (page.blocks.length === 1 || filtering);
    var cls = 'block ' + b.type + (b.type === 'todo' && b.checked ? ' done' : '') + (b.text ? '' : ' empty') + (solo ? ' show' : '');
    var ph = filtering ? 'Type to filter…' : PH[b.type];
    return h`<div ref=${ref} class=${cls} data-id=${b.id} data-ph=${ph}></div>`;
  };
})();
