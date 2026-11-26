window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useRef = U.useRef;

  function cellEl(wrap, r, c) { return wrap ? wrap.querySelector('[data-cell=' + JSON.stringify(r + ':' + c) + ']') : null; }
  function focusCell(wrap, r, c) {
    var el = cellEl(wrap, r, c);
    if (!el) return false;
    el.focus();
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* not a text field */ }
    return true;
  }
  function noFocus(e) { e.preventDefault(); }

  /* A table block: plain text fields inside the page. The first row is the header. Enter goes down a row (adding one at the end), arrows leave the table at its edges, Escape selects the whole table. */
  A.TableBlock = function TableBlock(props) {
    var page = props.page, b = props.b;
    var ref = useRef(null), cur = useRef({ r: 0, c: 0 });
    if (!Array.isArray(b.rows) || !b.rows.length || !b.rows[0].length) b.rows = A.newRows();
    var rows = b.rows, cols = rows[0].length;

    function edit(fn, r, c) {
      fn();
      S.focus = { id: b.id, then: function () { focusCell(ref.current, r, c); } };
      A.act.touch(page);
    }
    function addRow(at) {
      edit(function () { var row = []; for (var j = 0; j < cols; j++) row.push(''); rows.splice(at, 0, row); }, at, Math.min(cur.current.c, cols - 1));
    }
    function addCol() {
      var at = Math.min(cur.current.c + 1, cols);
      edit(function () { rows.forEach(function (row) { row.splice(at, 0, ''); }); }, Math.min(cur.current.r, rows.length - 1), at);
    }
    function delRow() {
      if (rows.length < 2) return;
      var r = Math.min(cur.current.r, rows.length - 1);
      edit(function () { rows.splice(r, 1); }, Math.min(r, rows.length - 2), Math.min(cur.current.c, cols - 1));
    }
    function delCol() {
      if (cols < 2) return;
      var c = Math.min(cur.current.c, cols - 1);
      edit(function () { rows.forEach(function (row) { row.splice(c, 1); }); }, Math.min(cur.current.r, rows.length - 1), Math.min(c, cols - 2));
    }
    function onCell(r, c, e) {
      rows[r][c] = e.target.value;
      A.history.typing = b.id + ':' + r + ':' + c;
      A.act.touch(page);
      A.history.typing = null;
    }
    function onKey(r, c, e) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key;
      if (k === 'Enter') {
        e.preventDefault(); e.stopPropagation();
        if (r + 1 < rows.length) focusCell(ref.current, r + 1, c); else addRow(rows.length);
        return;
      }
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation();
        var down = k === 'ArrowDown';
        if (focusCell(ref.current, r + (down ? 1 : -1), c)) return;
        var i = page.blocks.indexOf(b), nb = page.blocks[i + (down ? 1 : -1)];
        if (nb) A.act.focus(nb.id, down ? 'start' : 'end');
        return;
      }
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ref.current) A.dom.focus(ref.current); }
    }

    return h`<div ref=${ref} class='obj table-wrap' contenteditable='false' data-id=${b.id} tabindex='0' role='group' aria-label='Table'
      onKeyDown=${function (e) { A.objKey(e, page, b, function () { focusCell(ref.current, 0, 0); }); }}>
      <div class='table-scroll'>
        <table style=${{ minWidth: (cols * 96) + 'px' }}><tbody>
          ${rows.map(function (row, r) {
            return h`<tr key=${r}>${row.map(function (v, c) {
              return h`<td key=${c}><input type='text' value=${v} data-cell=${r + ':' + c} spellcheck='false'
                aria-label=${(r === 0 ? 'Header, column ' : 'Row ' + r + ', column ') + (c + 1)}
                onFocus=${function () { cur.current = { r: r, c: c }; }}
                onInput=${function (e) { onCell(r, c, e); }}
                onKeyDown=${function (e) { onKey(r, c, e); }} /></td>`;
            })}</tr>`;
          })}
        </tbody></table>
      </div>
      <div class='table-tools'>
        <button type='button' class='t-btn' tabindex='-1' onMouseDown=${noFocus} onClick=${function () { addRow(Math.min(cur.current.r + 1, rows.length)); }}>Add row</button>
        <button type='button' class='t-btn' tabindex='-1' onMouseDown=${noFocus} onClick=${addCol}>Add column</button>
        <button type='button' class='t-btn del' tabindex='-1' disabled=${rows.length < 2} onMouseDown=${noFocus} onClick=${delRow}>Delete row</button>
        <button type='button' class='t-btn del' tabindex='-1' disabled=${cols < 2} onMouseDown=${noFocus} onClick=${delCol}>Delete column</button>
      </div>
    </div>`;
  };
})();
