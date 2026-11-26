window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.Marks;
  function timerBar(id) {
    return document.querySelector('.todo-bar[data-for=' + JSON.stringify(id) + ']');
  }
  function PriorityBadge(props) {
    var b = props.b, ref = U.useRef(null);
    function place() {
      var badge = ref.current, row = A.dom.byId(b.id);
      if (!badge) return;
      badge.hidden = !row;
      if (!row) return;
      var bar = timerBar(b.id);
      var badgeWidth = badge.offsetWidth;
      var timerWidth = bar ? bar.getBoundingClientRect().width : 0;
      // Anchor the badge independently of timer visibility and timer width.
      var left = Math.round(row.offsetLeft + row.offsetWidth - badgeWidth - 8) + 'px';
      var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
      var top = Math.round(row.offsetTop + (parseFloat(cs.paddingTop) || 0) + line / 2 - 10) + 'px';
      if (badge.style.left !== left) badge.style.left = left;
      if (badge.style.top !== top) badge.style.top = top;
      // Keep the existing timer lane immediately to the left of the badge.
      if (bar) {
        var margin = (badgeWidth + 14) + 'px';
        if (bar.style.marginRight !== margin) bar.style.marginRight = margin;
      }
      var reserve = Math.ceil(timerWidth + badgeWidth + 30) + 'px';
      if (row.style.getPropertyValue('--priority-reserve') !== reserve) row.style.setProperty('--priority-reserve', reserve);
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var row = A.dom.byId(b.id), bar = timerBar(b.id);
      var observer = window.ResizeObserver ? new ResizeObserver(place) : null;
      if (observer) {
        if (row) observer.observe(row);
        if (bar) observer.observe(bar);
        if (ref.current) observer.observe(ref.current);
      }
      window.addEventListener('resize', place);
      return function () {
        if (observer) observer.disconnect();
        window.removeEventListener('resize', place);
        if (bar) bar.style.removeProperty('margin-right');
        if (row) row.style.removeProperty('--priority-reserve');
      };
    }, [b.id, props.page.id]);
    var descriptions = {running:'Running task', next:'Next task', waiting:'Earlier unfinished task'};
    var label = 'Priority ' + b.priority + (props.state ? ' · ' + descriptions[props.state] : '');
    return U.html`<span ref=${ref} class=${'priority-badge' + (props.state ? ' ' + props.state : '')} title=${label} aria-label=${label}>${b.priority}</span>`;
  }
  A.Marks = function MarksWithPriorities(props) {
    var page = props.page, states = A.priorities.states(page);
    U.useLayoutEffect(function () {
      A.tree.visible(page).forEach(function (b) {
        var row = A.dom.byId(b.id); if (!row) return;
        var assigned = b.type === 'todo' && !b.checked && A.priorities.number(b) !== null;
        row.classList.toggle('has-priority', assigned);
        row.classList.toggle('priority-next', assigned && states[b.id] === 'next');
        row.classList.toggle('priority-waiting', assigned && states[b.id] === 'waiting');
        if (!assigned) {
          row.style.removeProperty('--priority-reserve');
          var bar = timerBar(b.id);
          if (bar) bar.style.removeProperty('margin-right');
        }
      });
    });
    return U.html`<${U.Fragment}><${Original} ...${props}/>${A.tree.visible(page).filter(function (b) {
      return b.type === 'todo' && !b.checked && A.priorities.number(b) !== null;
    }).map(function (b) { return U.html`<${PriorityBadge} key=${b.id} page=${page} b=${b} state=${states[b.id]}/>`; })}<//>`;
  };
})();
