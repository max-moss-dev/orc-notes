window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, Original = A.Editor;
  var entries = [
    ['Choose component dropdown', 'Cmd+K'],
    ['Start / stop focused to-do timer', 'Option+S'],
    ['Insert to-do with one symbol', '+ then Space'],
    ['Insert bulleted list with one symbol', '- then Space or * then Space'],
    ['Insert quote with one symbol', '> then Space'],
    ['Insert heading with one symbol', '# then Space'],
    ['Nest to-do under previous to-do', 'Tab'],
    ['Move subtask out one level', 'Shift+Tab'],
    ['Toggle to-do completion', 'Cmd+Enter'],
    ['Choose block type by typing', '/ on an empty text line'],
    ['Choose menu item', 'Up / Down, then Enter'],
    ['Close block menu', 'Escape'],
    ['Add next block', 'Enter'],
    ['Insert line break', 'Shift+Enter'],
    ['Leave code or add text below', 'Cmd+Enter'],
    ['Leave quote or callout', 'Enter on its empty last line'],
    ['Convert block to text', 'Backspace at start'],
    ['Move block up / down', 'Cmd+Shift+Up / Down'],
    ['New page', 'Cmd+N'],
    ['Undo', 'Cmd+Z'],
    ['Redo', 'Cmd+Shift+Z or Cmd+Y'],
    ['Paste text or image', 'Cmd+V'],
    ['Copy / cut selected image', 'Cmd+C / Cmd+X'],
    ['Delete selected object', 'Backspace or Delete'],
    ['Resize focused image handle', 'Left / Right; Shift for larger steps'],
    ['Set image width to 10% / 100%', 'Home / End on resize handle'],
    ['Cancel image resize', 'Escape'],
    ['Next table row', 'Enter in a table cell'],
    ['Move between table rows', 'Up / Down in a table cell'],
    ['Select whole table', 'Escape in a table cell'],
    ['Open shortcuts', 'Cmd+/'],
    ['Other to-do prefixes', '[ ] Space, [] Space, - [ ] Space'],
    ['Completed to-do prefix', '[x] Space or - [x] Space'],
    ['Numbered list prefix', '1. Space'],
    ['Other heading prefixes', '## Space, ### Space'],
    ['Code prefix', '``` Space or ```python Space'],
    ['Divider prefix', '---']
  ];
  (A.componentKeys || []).forEach(function (entry) { entries.splice(1, 0, [entry.label + ' component', 'Option+' + entry.key]); });
  A.Shortcuts = function Shortcuts() {
    var os = U.useState(false), open = os[0], setOpen = os[1];
    var qs = U.useState(''), query = qs[0], setQuery = qs[1];
    var panel = U.useRef(null), input = U.useRef(null), previous = U.useRef(null);
    function show() { previous.current = document.activeElement; setQuery(''); setOpen(true); }
    U.useEffect(function () {
      function key(event) {
        if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key === '/') {
          event.preventDefault(); event.stopPropagation();
          if (open) setOpen(false); else show();
        }
      }
      document.addEventListener('keydown', key, true);
      return function () { document.removeEventListener('keydown', key, true); };
    }, [open]);
    U.useEffect(function () {
      if (!open) return;
      if (input.current) input.current.focus();
      function key(event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); return; }
        if (event.key !== 'Tab' || !panel.current) return;
        var nodes = panel.current.querySelectorAll('button:not(:disabled), input:not(:disabled)');
        var first = nodes[0], last = nodes[nodes.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      document.addEventListener('keydown', key, true);
      return function () {
        document.removeEventListener('keydown', key, true);
        var target = previous.current;
        if (target && target.isConnected) target.focus({ preventScroll: true });
      };
    }, [open]);
    var q = query.trim().toLowerCase();
    var shown = entries.filter(function (entry) { return entry.join(' ').toLowerCase().indexOf(q) !== -1; });
    return h`<${U.Fragment}>
      <button type='button' class='btn shortcuts-launch' aria-haspopup='dialog' onClick=${show}>Shortcuts <span aria-hidden='true'>⌘/</span></button>
      ${open ? h`<div class='shortcuts-shade' onMouseDown=${function (event) { if (event.target === event.currentTarget) setOpen(false); }}>
        <section ref=${panel} class='shortcuts-panel' role='dialog' aria-modal='true' aria-labelledby='shortcuts-title'>
          <div class='shortcuts-heading'><h2 id='shortcuts-title'>Shortcuts</h2><button type='button' class='btn' onClick=${function () { setOpen(false); }}>Close</button></div>
          <input ref=${input} class='search' type='search' aria-label='Search shortcuts' placeholder='Search shortcuts' value=${query} onInput=${function (event) { setQuery(event.target.value); }} />
          <p class='shortcuts-note'>Component shortcuts use two keys held together. Option is Alt. Use them with the caret in a block or an object selected. Text components keep your text; images, tables and dividers insert below a nonempty block. Cmd+K opens Insert on an empty text line or Turn into on existing text. Cmd shortcuts also accept Ctrl.</p>
          <p class='shortcuts-note'>Option+S starts or stops the timer with the caret in a to-do or subtask. Starting a timer stops any other running timer and reopens a completed to-do.</p>
          <p class='shortcuts-note'>For symbol prefixes, type the symbol at the start of a line, then press Space. Nesting requires a previous to-do. Older prefixes still work.</p>
          ${shown.length ? h`<dl class='shortcuts-list'>${shown.map(function (entry) { return h`<div class='shortcut-row' key=${entry[0]}><dt>${entry[0]}</dt><dd><kbd>${entry[1]}</kbd></dd></div>`; })}</dl>` : h`<p class='shortcuts-note' role='status'>No matching shortcuts. Clear the search to see all.</p>`}
        </section>
      </div>` : null}
    <//>`;
  };
  A.Editor = function EditorWithShortcuts() { return h`<${U.Fragment}><${Original} /><${A.Shortcuts} /><//>`; };
})();
