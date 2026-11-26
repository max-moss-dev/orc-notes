window.App = window.App || {};
/* Repeating scheduled to-dos. A schedule may carry repeat: {days: [0-6]} (0 = Sunday). When a repeating to-do is
   done, or its day has passed unstarted, it opens again at the same time on the next chosen weekday.
   Also holds the one day picker shared by the Tasks form and the Schedule dialog. */
(function () {
  var A = App, S = A.store, U = window.OrcUI, h = U.html;
  var SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ORDER = [1, 2, 3, 4, 5, 6, 0];
  var WORKDAYS = [1, 2, 3, 4, 5], EVERY = [1, 2, 3, 4, 5, 6, 0];

  function clean(list) {
    var seen = {};
    (list || []).forEach(function (d) { d = Number(d); if (d >= 0 && d <= 6 && Math.floor(d) === d) seen[d] = true; });
    return ORDER.filter(function (d) { return seen[d]; });
  }
  function same(a, b) { return a.length === b.length && a.every(function (d, i) { return d === b[i]; }); }
  function daysOf(b) {
    var r = b && b.schedule && b.schedule.repeat;
    return r && Array.isArray(r.days) ? clean(r.days) : [];
  }
  /* First occurrence strictly after `after`, at the time of day of `at`. 0 when there are no days. */
  function next(at, days, after) {
    days = clean(days);
    if (!days.length) return 0;
    var t = new Date(at), hh = t.getHours(), mm = t.getMinutes();
    var d = new Date(after); d.setHours(hh, mm, 0, 0);
    for (var i = 0; i < 9; i++) {
      if (days.indexOf(d.getDay()) !== -1 && d.getTime() > after) return d.getTime();
      d.setDate(d.getDate() + 1); d.setHours(hh, mm, 0, 0);
    }
    return 0;
  }
  /* First occurrence at or after max(at, floor). */
  function align(at, days, floor) { return next(at, days, Math.max(at, floor || 0) - 1) || at; }
  function label(days) {
    days = clean(days);
    if (!days.length) return '';
    if (same(days, EVERY)) return 'Every day';
    if (same(days, WORKDAYS)) return 'Weekdays';
    if (same(days, [6, 0])) return 'Weekends';
    return days.map(function (d) { return SHORT[d]; }).join(', ');
  }

  function startOfNextDay(at) { var d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); return d.getTime(); }
  var busy = false, timer = null;
  function roll() {
    if (busy || !S.loaded) return;
    busy = true;
    try {
      var now = Date.now();
      S.pages.forEach(function (page) {
        var changed = false, done = [];
        page.blocks.forEach(function (b) {
          if (b.type !== 'todo') return;
          var days = daysOf(b), at = b.schedule && Number(b.schedule.at);
          if (!days.length || !at) return;
          if (b.checked) {
            b.checked = false; b.schedule.at = next(at, days, Math.max(now, at)) || at; changed = true;
            done.push(b);
          } else if (!b.startedAt && !b.pausedAt && now >= startOfNextDay(at)) {
            b.schedule.at = next(at, days, now) || at; changed = true;
          }
        });
        if (changed) A.act.touch(page);
        if (done.length && A.schedule) A.setStatus('Done. “' + ((done[0].text || '').trim() || 'To-do') + '” repeats: next ' + A.schedule.when(done[0].schedule.at) + '.');
      });
    } finally { busy = false; }
  }
  function later() { if (timer) return; timer = setTimeout(function () { timer = null; roll(); }, 0); }

  /* One day picker: presets and one button per weekday. */
  function RepeatPicker(props) {
    var days = clean(props.days), off = !!props.disabled;
    function toggle(d) { props.onChange(clean(days.indexOf(d) >= 0 ? days.filter(function (x) { return x !== d; }) : days.concat(d))); }
    function preset(name, list) {
      var on = same(days, list);
      return h`<button type='button' class=${'btn repeat-preset' + (on ? ' on' : '')} aria-pressed=${on} disabled=${off} onClick=${function () { props.onChange(list.slice()); }}>${name}</button>`;
    }
    return h`<div class='repeat-picker' role='group' aria-label='Repeat on'>
      <div class='repeat-presets'><span class='repeat-title'>Repeat</span>${preset('Once', [])}${preset('Every day', EVERY)}${preset('Workdays', WORKDAYS)}</div>
      <div class='repeat-days'>${ORDER.map(function (d) {
        var on = days.indexOf(d) !== -1;
        return h`<button key=${d} type='button' class=${'repeat-day' + (on ? ' on' : '')} aria-pressed=${on} aria-label=${FULL[d]} title=${FULL[d]} disabled=${off} onClick=${function () { toggle(d); }}>${SHORT[d]}</button>`;
      })}</div>
    </div>`;
  }

  A.repeat = { days: daysOf, clean: clean, next: next, align: align, label: label, labelOf: function (b) { return label(daysOf(b)); }, roll: roll, WORKDAYS: WORKDAYS, EVERY: EVERY };
  A.RepeatPicker = RepeatPicker;
  if (A.subscribe) A.subscribe(later);
  setInterval(roll, 30000);
  setTimeout(roll, 2000);
})();
