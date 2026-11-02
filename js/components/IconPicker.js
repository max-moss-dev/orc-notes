window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var h = window.OrcUI.html;
  function prevent(e) { e.preventDefault(); }

  /* Popover with the callout icons; opened from the icon button of a callout (Marks.js). */
  A.IconPicker = function IconPicker() {
    var m = S.iconMenu;
    if (!m) return null;
    var p = A.act.active();
    var b = p && p.blocks.find(function (x) { return x.id === m.id; });
    if (!b) return null;
    var cur = b.icon || 'idea';
    function choose(k) {
      S.iconMenu = null;
      b.icon = k;
      A.act.touch(p);
    }
    return h`<div class='icon-pop' role='menu' aria-label='Callout icon' style=${{ top: m.top + 'px', left: m.left + 'px' }}>
      ${A.ICONS.map(function (i) {
        return h`<button key=${i.k} type='button' role='menuitem' class=${'ip' + (i.k === cur ? ' on' : '')} title=${i.label} aria-label=${i.label}
          onMouseDown=${prevent} onClick=${function () { choose(i.k); }}>${A.iconSvg(i.k)}</button>`;
      })}
    </div>`;
  };

  document.addEventListener('mousedown', function (e) {
    var t = e.target;
    if (S.iconMenu && !(t && t.closest && t.closest('.icon-pop, .bulb'))) { S.iconMenu = null; A.emit(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && S.iconMenu) { S.iconMenu = null; A.emit(); }
  }, true);
})();
