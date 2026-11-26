window.App = window.App || {};
(function () {
  var A = App;
  var U = window.OrcUI, h = U.html, useState = U.useState, useRef = U.useRef, useEffect = U.useEffect;
  function noFocus(e) { e.preventDefault(); }

  /* Language picker and copy button in the top-right corner of a code block. */
  A.CodeBar = function CodeBar(props) {
    var page = props.page, b = props.b;
    var ds = useState(false), done = ds[0], setDone = ds[1];
    var timer = useRef(null);
    useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
    var cur = b.lang || 'text';
    function copy() {
      var cb = navigator.clipboard;
      if (!cb || !cb.writeText) { A.setStatus('This view cannot copy text.', true); return; }
      cb.writeText(b.text || '').then(function () {
        setDone(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(function () { setDone(false); }, 1500);
      }).catch(function (e) { A.setStatus('Could not copy: ' + ((e && e.message) || e), true); });
    }
    function onLang(e) {
      b.lang = e.target.value;
      A.act.touch(page);
    }
    return h`<div class='code-bar' data-k='cbar' data-for=${b.id}>
      <select class='lang-sel' aria-label='Code language' onChange=${onLang}>
        ${A.hl.LANGS.map(function (l) { return h`<option key=${l.k} value=${l.k} selected=${l.k === cur}>${l.label}</option>`; })}
      </select>
      <button type='button' class='t-btn' tabindex='-1' aria-label='Copy code' onMouseDown=${noFocus} onClick=${copy}>${done ? 'Copied' : 'Copy'}</button>
    </div>`;
  };
})();
