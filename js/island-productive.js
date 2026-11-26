window.App = window.App || {};
(function () {
  /* The island page also shows a timer from Productive (started elsewhere) when no Notes task runs:
     pause / resume, stop and open the task. Loaded last so it runs after the other page scripts. */
  var transport = App.islandTransport;
  var $ = function (id) { return document.getElementById(id); };
  var task = $('task'), page = $('page'), remaining = $('remaining'), elapsed = $('elapsed'), limitTime = $('limit-time'), actions = document.querySelector('.actions'),
    stop = $('stop'), pause = $('pause-task'), pauseLabel = $('pause-task-label'), pauseIcon = $('pause-task-icon'), open = $('open'), error = $('error');
  var edit = $('edit-limit'), form = $('limit-form'), hours = $('hours'), mins = $('minutes'), removeBtn = $('remove'), cancel = $('cancel-limit'), save = $('save'), editLabel = $('edit-limit-label');
  var bar = $('limit-progress'), fill = $('limit-progress-fill');
  if (!transport || !edit || !form || !hours || !mins || !removeBtn || !cancel || !save || !task || !page || !remaining || !elapsed || !stop || !actions || !pause || !open) return;
  var notesIcon = document.querySelector('.task-icon svg');
  var productiveIcon = document.createElement('img');
  productiveIcon.src = App.productiveIcon;
  productiveIcon.alt = '';
  productiveIcon.width = 21;
  productiveIcon.height = 21;
  productiveIcon.hidden = true;
  if (notesIcon) notesIcon.after(productiveIcon);
  var view = null, noTask = true, ticker = null, pending = false;
  var keep = [edit, pause, stop, open];
  function two(n) { return n < 10 ? '0' + n : '' + n; }
  function clock(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); }
  function set(el, text) { if (el.textContent !== text) el.textContent = text; }
  function total() { return view.paused ? view.totalMs : Date.now() - view.startedAt + (view.baseMs || 0); }
  function progress() {
    var on = view && !view.paused && view.limitMs > 0, state = '', ratio = 0;
    if (on) {
      var used = (view.workedMs || 0) + Math.max(0, Date.now() - view.startedAt), left = view.limitMs - used;
      var raw = window.orc && window.orc.settings ? window.orc.settings.get('taskWarningMinutes') : null, warn = (raw == null ? 5 : Number(raw) || 0) * 60000;
      ratio = Math.max(0, Math.min(1, used / view.limitMs));
      state = left <= 0 ? 'over' : warn > 0 && left <= warn ? 'near' : '';
    }
    if (bar) bar.hidden = !on;
    if (fill) fill.style.transform = 'scaleX(' + ratio + ')';
    if (state) document.body.setAttribute('data-status', state); else document.body.removeAttribute('data-status');
  }
  function paint() {
    if (!view || !noTask) return;
    set(task, view.title); set(page, view.paused ? 'Paused · timer stopped in Productive' : 'Running in Productive');
    set(remaining, clock(total()));
    set(elapsed, 'Today on this task');
    if (limitTime) {
      if (view.limitMs > 0 && !view.paused) {
        var left = view.limitMs - ((view.workedMs || 0) + Math.max(0, Date.now() - view.startedAt));
        set(limitTime, (left >= 0 ? 'Time left: ' : 'Overtime: ') + clock(Math.abs(left))); limitTime.hidden = false;
      } else limitTime.hidden = true;
    }
    progress();
  }
  function layout() {
    if (!view || !noTask) return;
    if (notesIcon) {
      notesIcon.style.display = 'none';
      productiveIcon.hidden = false;
    }
    actions.hidden = false;
    Array.prototype.forEach.call(actions.querySelectorAll('button'), function (button) { button.hidden = keep.indexOf(button) < 0; button.disabled = pending; });
    set(pauseLabel, view.paused ? 'Resume' : 'Pause');
    pause.setAttribute('aria-label', view.paused ? 'Resume timer' : 'Pause timer');
    if (pauseIcon) pauseIcon.setAttribute('d', view.paused ? 'M7 4l14 8-14 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z');
    if (editLabel) set(editLabel, view.limitMs > 0 ? 'Edit limit' : 'Set limit');
    if (!view.taskId) edit.disabled = true;
    set(open.querySelector('span'), 'Open task'); open.title = 'Open task in Productive';
    paint();
    if (view.paused) { clearInterval(ticker); ticker = null; } else if (!ticker) ticker = setInterval(paint, 1000);
    window.dispatchEvent(new Event('resize'));
  }
  function closeForm() { if (form) { form.hidden = true; edit.setAttribute('aria-expanded', 'false'); window.dispatchEvent(new Event('resize')); } }
  function showForm() {
    var lim = (view.limitMs || 0) / 60000;
    hours.value = lim ? String(Math.floor(lim / 60)) : ''; mins.value = lim ? String(Math.round(lim % 60)) : '';
    [hours, mins, save, cancel, removeBtn].forEach(function (el) { el.disabled = false; });
    removeBtn.hidden = !view.custom; form.hidden = false; edit.setAttribute('aria-expanded', 'true'); if (error) error.textContent = '';
    window.dispatchEvent(new Event('resize')); hours.focus({ preventScroll: true });
  }
  function restore() {
    if (notesIcon) {
      notesIcon.style.removeProperty('display');
      productiveIcon.hidden = true;
    }
    closeForm();
    if (bar) bar.hidden = true; document.body.removeAttribute('data-status');
    clearInterval(ticker); ticker = null;
    Array.prototype.forEach.call(actions.querySelectorAll('button'), function (button) { button.hidden = false; });
    set(open.querySelector('span'), 'Open to-do'); open.title = 'Open to-do';
  }
  function send(type, extra) {
    if (!view || !noTask || pending) return;
    pending = true; layout(); if (error) error.textContent = '';
    transport.post(Object.assign({ source: 'notes-island', type: type }, extra || {}), 'main').catch(function (e) { pending = false; layout(); if (error) error.textContent = e.message || String(e); });
  }
  transport.on(function (event) {
    var data = event && event.type === 'message' && event.data;
    if (!data || data.source !== 'notes-main') return;
    if (data.type === 'result' && pending) { pending = false; if (data.error && error) error.textContent = data.error; else closeForm(); layout(); return; }
    if (data.type !== 'state') return;
    var was = !!view && noTask;
    view = data.productive || null; noTask = !data.task;
    if (view && noTask) layout(); else if (was) restore();
  });
  function on(button, type) {
    button.addEventListener('click', function (event) {
      if (!view || !noTask) return;
      event.stopImmediatePropagation(); event.preventDefault();
      send(typeof type === 'function' ? type() : type);
    }, true);
  }
  function guard(el, type, fn) {
    el.addEventListener(type, function (event) {
      if (!view || !noTask) return;
      event.stopImmediatePropagation(); event.preventDefault(); fn(event);
    }, true);
  }
  guard(edit, 'click', function () { if (form.hidden) showForm(); else closeForm(); });
  guard(cancel, 'click', closeForm);
  guard(removeBtn, 'click', function () { send('productive-limit', { minutes: 0 }); });
  guard(form, 'submit', function () {
    var hh = hours.value.trim() ? Number(hours.value) : 0, mm = mins.value.trim() ? Number(mins.value) : 0;
    if (!isFinite(hh) || hh < 0 || Math.floor(hh) !== hh) { error.textContent = 'Hours must be a whole number of 0 or more.'; return; }
    if (!isFinite(mm) || mm < 0 || mm >= 60) { error.textContent = 'Minutes must be 0 or more and less than 60.'; return; }
    if (hh * 60 + mm <= 0) { error.textContent = 'Enter a limit greater than zero.'; return; }
    send('productive-limit', { minutes: hh * 60 + mm });
  });
  on(stop, 'productive-stop'); on(open, 'productive-open');
  on(pause, function () { return view.paused ? 'productive-resume' : 'productive-pause'; });
})();
