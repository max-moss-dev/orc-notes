window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, useMemo = U.useMemo;
  /* A coloured copy of a code block's text, drawn exactly over it (Marks.js places it). While it is shown the block's own text is transparent, so typing, caret and selection stay native. */
  A.CodeHl = function CodeHl(props) {
    var b = props.b;
    var toks = useMemo(function () { return A.hl.tokenize(b.lang, b.text); }, [b.lang, b.text]);
    return h`<div class='code-hl' data-k='hl' data-for=${b.id} aria-hidden='true'>${toks.map(function (t) {
      return t[0] ? h`<span class=${'tk-' + t[0]}>${t[1]}</span>` : t[1];
    })}</div>`;
  };
})();
