window.App = window.App || {};
(function () {
  var A = App, S = A.store;
  var CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function utc(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }
  function esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function unesc(t) { return String(t).replace(/\\([nN,;\\])/g, function (m, c) { return c.toLowerCase() === 'n' ? ' ' : c; }); }
  function fold(line) {
    var out = [];
    while (line.length > 73) { out.push(line.slice(0, 73)); line = ' ' + line.slice(73); }
    out.push(line);
    return out.join('\r\n');
  }
  function scheduled() {
    var list = [];
    S.pages.forEach(function (page) {
      page.blocks.forEach(function (b) {
        if (b.type !== 'todo' || b.checked) return;
        var s = A.schedule && A.schedule.of(b);
        if (s) list.push({ b: b, page: page, s: s });
      });
    });
    return list.sort(function (x, y) { return x.s.at - y.s.at; });
  }
  /* RRULE for a repeating to-do: daily when every day is chosen, otherwise weekly on those days. */
  function rule(b) {
    var days = A.repeat ? A.repeat.days(b) : [];
    if (!days.length) return '';
    if (days.length === 7) return 'RRULE:FREQ=DAILY';
    return 'RRULE:FREQ=WEEKLY;BYDAY=' + days.map(function (d) { return CODES[d]; }).join(',');
  }
  function build(items) {
    var now = utc(Date.now());
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Orc Notes//EN', 'CALSCALE:GREGORIAN'];
    items.forEach(function (item) {
      var minutes = Math.round((Number(item.b.timeLimitMs) || 30 * 60000) / 60000);
      lines.push('BEGIN:VEVENT', 'UID:' + item.b.id + '@orc-notes', 'DTSTAMP:' + now,
        'DTSTART:' + utc(item.s.at), 'DTEND:' + utc(item.s.at + Math.max(5, minutes) * 60000));
      var r = rule(item.b);
      if (r) lines.push(r);
      lines.push('SUMMARY:' + esc((item.b.text || '').trim() || 'To-do'),
        'DESCRIPTION:' + esc('Notes: ' + ((item.page.title || '').trim() || 'Untitled')),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc((item.b.text || '').trim() || 'To-do'),
        'TRIGGER:-PT' + Math.max(0, Math.round(item.s.lead)) + 'M', 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function exportAll() {
    var items = scheduled();
    if (!items.length) throw new Error('No scheduled tasks to export. Add a task with a time first.');
    var blob = new Blob([build(items)], { type: 'text/calendar' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'notes-tasks.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    return items.length;
  }
  function parseDate(value, params) {
    var v = String(value).trim(), m;
    if (/VALUE=DATE(?!-)/i.test(params) || /^\d{8}$/.test(v)) {
      m = /^(\d{4})(\d{2})(\d{2})/.exec(v);
      return m ? new Date(+m[1], +m[2] - 1, +m[3], 9, 0, 0).getTime() : NaN;
    }
    m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v);
    if (!m) return NaN;
    var parts = [+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)];
    return m[7] ? Date.UTC.apply(null, parts) : new Date(parts[0], parts[1], parts[2], parts[3], parts[4], parts[5]).getTime();
  }
  /* Days of the week of a simple RRULE (daily, or weekly with BYDAY); null for anything else. */
  function parseRule(value, at) {
    var parts = {};
    String(value).split(';').forEach(function (p) { var i = p.indexOf('='); if (i > 0) parts[p.slice(0, i).toUpperCase()] = p.slice(i + 1).toUpperCase(); });
    if (parts.FREQ === 'DAILY' && !parts.BYDAY) return A.repeat ? A.repeat.EVERY.slice() : null;
    if (parts.FREQ !== 'WEEKLY') return null;
    var days = parts.BYDAY ? parts.BYDAY.split(',').map(function (c) { return CODES.indexOf(c.replace(/^[+-]?\d+/, '')); }).filter(function (d) { return d >= 0; }) : [new Date(at).getDay()];
    return days.length ? days : null;
  }
  function parse(text) {
    var lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/), events = [], cur = null;
    lines.forEach(function (line) {
      if (/^BEGIN:VEVENT/i.test(line)) { cur = {}; return; }
      if (/^END:VEVENT/i.test(line)) {
        if (cur && cur.title && isFinite(cur.at)) {
          if (cur.rrule) { var days = parseRule(cur.rrule, cur.at); if (days) cur.days = days; }
          events.push(cur);
        }
        cur = null; return;
      }
      if (!cur) return;
      var i = line.indexOf(':'); if (i < 0) return;
      var head = line.slice(0, i), value = line.slice(i + 1), name = head.split(';')[0].toUpperCase();
      if (name === 'SUMMARY') cur.title = unesc(value).trim();
      else if (name === 'DTSTART') cur.at = parseDate(value, head);
      else if (name === 'RRULE') cur.rrule = value;
    });
    return events;
  }
  function importText(text) {
    var events = parse(text), today = new Date(); today.setHours(0, 0, 0, 0);
    var existing = {};
    scheduled().forEach(function (item) { existing[item.s.at + '|' + (item.b.text || '').trim()] = 1; });
    var page = A.act.taskInbox(), added = 0, skipped = 0;
    events.forEach(function (ev) {
      var days = ev.days && A.repeat ? A.repeat.clean(ev.days) : [];
      var at = days.length ? A.repeat.align(ev.at, days, today.getTime()) : ev.at;
      var key = at + '|' + ev.title;
      if ((!days.length && at < today.getTime()) || existing[key]) { skipped++; return; }
      existing[key] = 1;
      var b = A.blk('todo', ev.title.slice(0, 240));
      b.schedule = { at: at };
      if (days.length) b.schedule.repeat = { days: days };
      var last = page.blocks[page.blocks.length - 1];
      var beforeBlank = last && last.type === 'p' && !last.parentId && !(last.text || '').trim();
      A.act.insert(page, page.blocks.length - (beforeBlank ? 1 : 0), b);
      added++;
    });
    return { added: added, skipped: skipped, total: events.length };
  }
  function importFile(file) {
    return file.text().then(importText);
  }
  A.calendar = { exportAll: exportAll, importFile: importFile, build: build, parse: parse };
})();
