window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.Marks;
  function PriorityBadge(props) {
    var b = props.b, ref = U.useRef(null);
    function place() {
      var badge = ref.current, row = A.dom.byId(b.id);
      if (!badge) return;
      badge.hidden = !row;
      if (!row) return;
      var bar = document.querySelector('.todo-bar[data-for=' + JSON.stringify(b.id) + ']');
      var timerWidth = bar ? bar.getBoundingClientRect().width : 0;
      var reserve = Math.ceil(timerWidth + badge.offsetWidth + 24);
      var value = reserve + 'px';
      if (row.style.getPropertyValue('--priority-reserve') !== value) row.style.setProperty('--priority-reserve', value);
      var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
      var left = Math.round(row.offsetLeft + row.offsetWidth - timerWidth - badge.offsetWidth - 14) + 'px';
      var top = Math.round(row.offsetTop + (parseFloat(cs.paddingTop) || 0) + line / 2 - 10) + 'px';
      if (badge.style.left !== left) badge.style.left = left;
      if (badge.style.top !== top) badge.style.top = top;
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var row = A.dom.byId(b.id), bar = document.querySelector('.todo-bar[data-for=' + JSON.stringify(b.id) + ']');
      var observer = window.ResizeObserver ? new ResizeObserver(place) : null;
      if (observer) { if (row) observer.observe(row); if (bar) observer.observe(bar); if (ref.current) observer.observe(ref.current); }
      window.addEventListener('resize', place);
      return function () { if (observer) observer.disconnect(); window.removeEventListener('resize', place); };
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
        if (!assigned) row.style.removeProperty('--priority-reserve');
      });
    });
    return U.html`<${U.Fragment}><${Original} ...${props}/>${A.tree.visible(page).filter(function (b) {
      return b.type === 'todo' && !b.checked && A.priorities.number(b) !== null;
    }).map(function (b) { return U.html`<${PriorityBadge} key=${b.id} page=${page} b=${b} state=${states[b.id]}/>`; })}<//>`;
  };
})();
