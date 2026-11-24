window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var U = window.OrcUI, h = U.html, useState = U.useState, useRef = U.useRef, useEffect = U.useEffect;

  function trashIcon() {
    return h`<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'/></svg>`;
  }

  A.Sidebar = function Sidebar() {
    var as = useState(null), armed = as[0], setArmed = as[1];
    var timer = useRef(null);
    useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);

    var q = S.query.trim().toLowerCase();
    var pages = S.pages.filter(function (p) {
      if (!q) return true;
      return (p.title + ' ' + p.blocks.map(function (b) { return b.text || ''; }).join(' ')).toLowerCase().indexOf(q) !== -1;
    });
    function newPage() {
      var p = A.act.newPage('', null);
      A.act.focus('title', 0);
      return p;
    }
    A.newPage = newPage;

    function disarm() { clearTimeout(timer.current); setArmed(null); }
    /* First click arms the row's delete button for 3 seconds; a second click deletes the page. */
    function onDel(p) {
      if (armed !== p.id) {
        clearTimeout(timer.current);
        setArmed(p.id);
        timer.current = setTimeout(function () { setArmed(null); }, 3000);
        return;
      }
      disarm();
      var name = p.title.trim() || 'Untitled';
      A.act.deletePage(p.id);
      A.setStatus('Deleted page: ' + name);
    }

    return h`<aside id='side' class=${S.sideOpen ? 'open' : ''}>
      <nav class='planning-nav' aria-label='Notes workspace'>
        <button type='button' aria-pressed=${S.view === 'tasks'} onClick=${function () { A.act.showView('tasks'); }}>Tasks</button>
        <button type='button' aria-pressed=${S.view === 'notes'} onClick=${function () { A.act.showView('notes'); }}>Notes</button>
      </nav>
      <div class='side-top'>
        <input class='search' type='search' placeholder='Search' aria-label='Search pages' value=${S.query}
          onInput=${function (e) { S.query = e.target.value; A.emit(); }} />
      </div>
      <div class='list'>
        ${pages.length ? pages.map(function (p) {
          var cur = S.view === 'notes' && p.id === S.activeId, on = armed === p.id, title = p.title.trim() || 'Untitled';
          return h`<div key=${p.id} class=${'row' + (cur ? ' cur' : '')}>
            <button type='button' class='item' aria-current=${cur ? 'true' : 'false'} onClick=${function () { A.act.select(p.id); }}>
              ${p.pageIcon && A.icons ? A.icons.view(p.pageIcon, 'side-icon') : null}<span class='t'>${title}</span></button>
            <button type='button' class=${'row-del' + (on ? ' armed' : '')}
              title=${on ? 'Click again to delete' : 'Delete page'}
              aria-label=${on ? 'Confirm delete ' + title : 'Delete page ' + title}
              onClick=${function (e) { e.stopPropagation(); onDel(p); }}
              onKeyDown=${function (e) { if (e.key === 'Escape' && on) { e.stopPropagation(); disarm(); } }}
              onBlur=${function () { if (on) disarm(); }}>${on ? 'Delete' : trashIcon()}</button>
          </div>`;
        }) : h`<div class='empty-side'>${q ? 'No pages match this search.' : 'No pages yet. Click New page to create one.'}</div>`}
        <div key='add-page'>
          <button type='button' class='add-page' title='New page (Cmd+N)' aria-label='New page' onClick=${newPage}>
            <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 5v14M5 12h14'/></svg><span>New page</span>
          </button>
        </div>
      </div>
      <div class=${'side-foot' + (S.status.bad ? ' bad' : '')} aria-live='polite'>${S.status.text}</div>
    </aside>`;
  };
})();
