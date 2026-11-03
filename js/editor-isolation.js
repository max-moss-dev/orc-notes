window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.Editor;

  /* Browser-created siblings are outside Preact's block list. Remove only
     unmanaged nodes; retain all rendered blocks and their editable contents. */
  function clean(page, host) {
    if (!host || A.act.active() !== page) return;
    var ids = new Set(A.tree.visible(page).map(function (b) { return b.id; }));
    Array.prototype.slice.call(host.childNodes).forEach(function (node) {
      if (node.nodeType === 1 && ids.has(node.getAttribute('data-id'))) return;
      if (node.nodeType === 1) {
        Array.prototype.slice.call(node.querySelectorAll('[data-id]')).forEach(function (row) {
          if (ids.has(row.getAttribute('data-id'))) host.insertBefore(row, node);
        });
      }
      if (node.parentNode === host) host.removeChild(node);
    });
    if (A.updateCurLine) A.updateCurLine();
    if (A.placeNestedMarks) A.placeNestedMarks();
  }

  function PageEditor(props) {
    var page = props.page;
    U.useLayoutEffect(function () {
      clean(page, document.getElementById('blocks'));
    });
    U.useEffect(function () {
      var host = document.getElementById('blocks'), pending = null, composing = false;
      if (!host) return;
      function schedule() {
        if (composing || pending !== null) return;
        pending = requestAnimationFrame(function () {
          pending = null;
          if (!composing && host.isConnected) clean(page, host);
        });
      }
      function start() { composing = true; }
      function end() { composing = false; schedule(); }
      host.addEventListener('input', schedule);
      host.addEventListener('compositionstart', start);
      host.addEventListener('compositionend', end);
      return function () {
        if (pending !== null) cancelAnimationFrame(pending);
        host.removeEventListener('input', schedule);
        host.removeEventListener('compositionstart', start);
        host.removeEventListener('compositionend', end);
      };
    }, [page.id]);
    return U.html`<${Original} />`;
  }

  /* A page owns its editing DOM, including native selection and temporary nodes. */
  A.Editor = function Editor() {
    var page = A.act.active();
    return U.html`<${PageEditor} key=${page.id} page=${page} />`;
  };
})();
