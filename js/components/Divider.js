window.App = window.App || {};
(function () {
  var A = App;
  var h = window.OrcUI.html;

  /* A horizontal rule. A click selects it as one object; Backspace removes it. */
  A.Divider = function Divider(props) {
    var page = props.page, b = props.b;
    function onDown(e) {
      if (e.button !== 0) return;
      e.preventDefault();
      A.dom.focus(e.currentTarget);
    }
    return h`<div class='obj hr-wrap' contenteditable='false' data-id=${b.id} tabindex='0' role='separator' aria-label='Divider'
      onMouseDown=${onDown} onKeyDown=${function (e) { A.objKey(e, page, b); }}><hr /></div>`;
  };
})();
