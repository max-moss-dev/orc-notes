window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, h = U.html;
  var OriginalMarks = A.Marks;

  function Stop(props) {
    var ref = U.useRef(null), b = props.b;
    function place() {
      var button = ref.current, row = A.dom.byId(b.id), host = document.getElementById('blocks');
      if (!button || !row || !host) return;
      var top = Math.round(row.offsetTop + (parseFloat(getComputedStyle(row).paddingTop) || 0) + (parseFloat(getComputedStyle(row).lineHeight) || 23) / 2 - 11) + 'px';
      var left = (host.offsetLeft - 28) + 'px';
      var backgroundLeft = (host.offsetLeft - 32 - row.offsetLeft) + 'px';
      if (button.style.top !== top) button.style.top = top;
      if (button.style.left !== left) button.style.left = left;
      if (row.style.getPropertyValue('--active-left') !== backgroundLeft) row.style.setProperty('--active-left', backgroundLeft);
    }
    U.useLayoutEffect(function () { place(); });
    U.useEffect(function () {
      var host = document.getElementById('blocks');
      var observer = host && window.ResizeObserver ? new ResizeObserver(place) : null;
      if (observer) observer.observe(host);
      window.addEventListener('resize', place);
      return function () { if (observer) observer.disconnect(); window.removeEventListener('resize', place); };
    }, [b.id]);
    return h`<button ref=${ref} type='button' class='timer-left-stop' title='Stop timer' aria-label=${'Stop timer: ' + ((b.text || '').trim() || 'To-do')} onMouseDown=${function (e) { e.preventDefault(); }} onClick=${function () { A.timer.toggle(props.page, b); }}><svg viewBox='0 0 16 16' aria-hidden='true'><rect x='1.5' y='1.5' width='13' height='13' rx='3'/></svg></button>`;
  }

  A.Marks = function MarksWithStop(props) {
    return h`<${U.Fragment}><${OriginalMarks} page=${props.page} />${props.page.blocks.filter(function (b) { return b.type === 'todo' && b.startedAt; }).map(function (b) { return h`<${Stop} key=${b.id} page=${props.page} b=${b} />`; })}<//>`;
  };
})();
