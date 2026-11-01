window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useRef = U.useRef, useLayoutEffect = U.useLayoutEffect;
  var PH = { p: '', h1: 'Heading', h2: 'Heading', todo: 'To-do', bul: 'List item' };

  /* One line of the page. Editing happens in the shared #blocks surface (see keys.js). An empty block holds a single <br>. */
  A.Block = function Block(props) {
    var page = props.page, b = props.b;
    var ref = useRef(null);
    useLayoutEffect(function () {
      var el = ref.current;
      if (!el) return;
      if (b.text) el.textContent = b.text;
      else { el.textContent = ''; el.appendChild(document.createElement('br')); }
    }, []);
    var cls = 'block' + (b.type === 'h1' ? ' h1' : b.type === 'h2' ? ' h2' : '') + (b.type === 'todo' && b.checked ? ' done' : '') + (b.text ? '' : ' empty');
    var ph = PH[b.type];
    if (b.type === 'p' && page.blocks.length === 1) ph = 'Type / for commands';
    var mark = null;
    if (b.type === 'todo') {
      mark = h`<input type='checkbox' checked=${b.checked} aria-label='Done' onChange=${function (e) { b.checked = e.target.checked; A.act.touch(page); }} />`;
    } else if (b.type === 'bul') mark = '\u2022';
    return h`<div class='row'><div class='mark' contenteditable='false'>${mark}</div>
      <div ref=${ref} class=${cls} data-id=${b.id} data-ph=${ph}></div></div>`;
  };
})();
