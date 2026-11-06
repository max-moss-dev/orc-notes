window.App = window.App || {};
(function () {
  var transport = App.islandTransport;
  var button = document.getElementById('pause-task'), label = document.getElementById('pause-task-label'), icon = document.getElementById('pause-task-icon');
  var elapsed = document.getElementById('elapsed'), error = document.getElementById('error');
  if (!transport || !button || !label || !icon || !elapsed || !error) return;
  var current = null, pending = false, timer = null;
  function paint() {
    button.disabled = !current || pending;
    var paused = !!(current && current.paused), text = paused ? 'Resume' : 'Pause';
    if (label.textContent !== text) label.textContent = text;
    button.setAttribute('aria-label', paused ? 'Resume task' : 'Pause task');
    var path = paused ? 'M7 4l14 8-14 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z';
    if (icon.getAttribute('d') !== path) icon.setAttribute('d', path);
    if (current) elapsed.textContent = paused ? 'Total time · Paused' : 'Total time';
  }
  transport.on(function (event) {
    var data = event && event.type === 'message' && event.data;
    if (!data || data.source !== 'notes-main') return;
    if (data.type === 'state') current = data.task || null;
    if (data.type === 'result' && pending) {
      pending = false; clearTimeout(timer);
      if (data.error) error.textContent = data.error;
    }
    paint();
  });
  button.addEventListener('click', function () {
    if (!current || pending) return;
    pending = true; paint(); error.textContent = '';
    timer = setTimeout(function () { pending = false; paint(); error.textContent = 'Notes did not respond. Open Notes, then try again.'; }, 8000);
    transport.post({source:'notes-island',type:current.paused ? 'resume' : 'pause',key:current.key}, 'main').catch(function (err) {
      pending = false; clearTimeout(timer); paint(); error.textContent = err.message || String(err);
    });
  });
  window.addEventListener('pagehide', function () { clearTimeout(timer); });
  paint(); transport.post({source:'notes-island',type:'ready'},'main').catch(function (err) { error.textContent = err.message || String(err); });
})();
