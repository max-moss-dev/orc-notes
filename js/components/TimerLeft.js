window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html, Original = A.Marks;

  function RunningStop(props) {
    var page = props.page, b = props.b, ref = U.useRef(null);
    function place() {
      var button = ref.current, row = A.dom.byId(b.id);
      if (!button) return;
      button.hidden = !row;
      if (!row) return;
      var cs = getComputedStyle(row), line = parseFloat(cs.lineHeight) || 23;
      var children = A.tree && A.tree.descendants(page, b.id).length;
      var origin = row.offsetLeft - 20;
      var gap = children ? 28 : 6;
      var left = (origin - gap - 28) + 'px';
      var top = Math.round(row.offsetTop + (parseFloat(cs.paddingTop) || 0) + line / 2 - 11) + 'px';
      if (button.style.left !== left) button.style.left = left;
      if (button.style.top !== top) button.style.top = top;
    }
    U.useLayoutEffect(place);
    U.useEffect(function () {
      var host = document.getElementById('blocks');
      var observer = host && window.ResizeObserver ? new ResizeObserver(place) : null;
      if (observer) observer.observe(host);
      window.addEventListener('resize', place);
      return function () {
        if (observer) observer.disconnect();
        window.removeEventListener('resize', place);
      };
    }, [page.id, b.id]);
    return h`<button ref=${ref} type='button' class='timer-left-stop persistent-stop' title='Stop timer' aria-label=${'Stop timer: ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${function (event) { event.preventDefault(); }} onClick=${function () {
      try {
        if (b.startedAt) A.timer.toggle(page, b);
      } catch (error) {
        A.setStatus('Could not stop timer: ' + error.message, true);
      }
    }}><svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg></button>`;
  }

  A.Marks = function MarksWithRunningStop(props) {
    var visible = A.tree ? A.tree.visible(props.page) : props.page.blocks;
    return h`<${U.Fragment}><${Original} ...${props} />${visible.filter(function (b) {
      return b.type === 'todo' && !!b.startedAt;
    }).map(function (b) {
      return h`<${RunningStop} key=${b.id} page=${props.page} b=${b} />`;
    })}<//>`;
  };
})();
