window.App = window.App || {};
(function () {
  function pad(value) { return String(value).padStart(2, '0'); }
  function dateValue(timestamp) {
    var d = new Date(timestamp);
    return String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function timeValue(timestamp) {
    var d = new Date(timestamp);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function timestamp(original, date, time) {
    var day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    var clock = /^(\d{1,2}):(\d{2})$/.exec(String(time || '').trim());
    var d = new Date(original);
    if (!day || !clock || !isFinite(d.getTime())) return NaN;
    var year = +day[1], month = +day[2], number = +day[3], hour = +clock[1], minute = +clock[2];
    if (year < 1 || month < 1 || month > 12 || number < 1 || number > 31 || hour > 23 || minute > 59) return NaN;
    var seconds = d.getSeconds(), milliseconds = d.getMilliseconds();
    d.setHours(12, 0, 0, 0);
    d.setFullYear(year, month - 1, number);
    d.setHours(hour, minute, seconds, milliseconds);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== number || d.getHours() !== hour || d.getMinutes() !== minute) return NaN;
    return d.getTime();
  }
  function interval(session, startDate, startTime, endDate, endTime) {
    var start = timestamp(session.start, startDate, startTime), end = timestamp(session.end, endDate, endTime);
    if (!isFinite(start) || !isFinite(end)) throw new Error('Choose valid dates and 24-hour times, such as 09:30.');
    if (end <= start) throw new Error('End date and time must be after start date and time.');
    return {start:start, end:end};
  }
  function range(session) {
    var start = new Date(session.start), end = new Date(session.end);
    var options = {year:'numeric', month:'short', day:'numeric'};
    return 'Start: ' + start.toLocaleDateString([], options) + ' ' + timeValue(session.start) + ' · End: ' + end.toLocaleDateString([], options) + ' ' + timeValue(session.end);
  }
  App.intervalDates = {dateValue:dateValue, timeValue:timeValue, timestamp:timestamp, interval:interval, range:range};
})();
