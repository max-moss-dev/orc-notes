window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var h = window.OrcUI.html;

  A.Sidebar = function Sidebar() {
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
    return h`<aside id="side" class=${S.sideOpen ? 'open' : ''}>
      <div class="side-top">
        <input class="search" type="search" placeholder="Search" aria-label="Search pages" value=${S.query}
          onInput=${function (e) { S.query = e.target.value; A.emit(); }} />
        <button class="btn icon" title="New page (Cmd+N)" aria-label="New page" onClick=${newPage}>
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      <div class="list">
        ${pages.length ? pages.map(function (p) {
          return h`<button key=${p.id} type="button" class="item" aria-current=${p.id === S.activeId ? 'true' : 'false'} onClick=${function () { A.act.select(p.id); }}>
            <span class="t">${p.title.trim() || 'Untitled'}</span></button>`;
        }) : h`<div class="empty-side">${q ? 'No pages match this search.' : 'No pages yet. Press + to create one.'}</div>`}
      </div>
      <div class=${'side-foot' + (S.status.bad ? ' bad' : '')} aria-live="polite">${S.status.text}</div>
    </aside>`;
  };
})();
