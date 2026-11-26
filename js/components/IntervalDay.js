window.App = window.App || {};
(function () {
  var A = App, U = window.OrcUI, Original = A.TodoTimer;
  function hasClass(node, name) {
    return !!(node && node.props && String(node.props.class || '').split(/\s+/).indexOf(name) !== -1);
  }
  function copy(node, children, key, extra) {
    return U.h(node.type, Object.assign({}, node.props, extra || {}, {key:key == null ? node.key : key, children:children}));
  }
  function editActions(node, dayKey, selectDay) {
    if (Array.isArray(node)) return node.map(function (child) { return editActions(child, dayKey, selectDay); });
    if (!node || !node.props) return node;
    var extra = {};
    if (node.type === 'button' && node.props.children === 'Edit') {
      var click = node.props.onClick;
      extra.onClick = function (event) {
        selectDay(dayKey);
        if (click) click(event);
      };
    }
    return copy(node, editActions(node.props.children, dayKey, selectDay), null, extra);
  }
  function segmentRow(row, item, props) {
    if (!row) return null;
    var dayKey = props.day.key;
    var children = [].concat(row.props.children || []).map(function (child) {
      if (hasClass(child, 'timer-session-head')) {
        return copy(child, [].concat(child.props.children || []).map(function (part) {
          return part && part.type === 'strong' ? copy(part, A.timer.format(item.duration, false)) : editActions(part, dayKey, props.selectDay);
        }));
      }
      if (hasClass(child, 'timer-session-range') || (child && child.type === 'form' && hasClass(child, 'timer-edit') && props.editDay !== dayKey)) {
        return U.html`<span class='timer-session-range'>${A.intervalDates.range({start:item.start,end:item.end})}</span>`;
      }
      return child;
    });
    return copy(row, children, dayKey + ':' + item.index);
  }
  A.IntervalDay = function IntervalDay(props) {
    var day = props.day;
    var state = U.useState(day.key === A.intervalDates.dateValue(Date.now()));
    var open = state[0], setOpen = state[1];
    var split = day.items.some(function (item) { return item.split; });
    return U.html`<details class='timer-day' data-day=${day.key} open=${open} onToggle=${function (event) { setOpen(event.currentTarget.open); }}>
      <summary aria-label=${A.intervalDays.label(day) + ', total ' + A.timer.format(day.total, false)}>
        <svg class='timer-day-chevron' viewBox='0 0 16 16' aria-hidden='true'><path d='m6 4 4 4-4 4'/></svg>
        <span class='timer-day-label'>${A.intervalDays.label(day)}</span><span class='timer-day-total'>${A.timer.format(day.total, false)}</span>
      </summary>
      <div class='timer-day-body'>${split ? U.html`<p class='timer-day-note'>Time within this day. Edit changes the full interval.</p>` : null}${day.items.map(function (item) { return segmentRow(props.rows[item.index], item, props); })}</div>
    </details>`;
  };
  function grouped(rows, sessions, editDay, selectDay) {
    var byIndex = {};
    rows.forEach(function (row) { byIndex[Number(row.key)] = row; });
    return A.intervalDays.group(sessions).map(function (day) {
      return U.h(A.IntervalDay, {key:day.key,day:day,rows:byIndex,editDay:editDay,selectDay:selectDay});
    });
  }
  function replace(children, sessions, editDay, selectDay) {
    if (!Array.isArray(children)) return children;
    if (children.length && children.every(function (node) { return hasClass(node, 'timer-session'); })) {
      return grouped(children, sessions, editDay, selectDay);
    }
    return children.map(function (child) { return Array.isArray(child) ? replace(child, sessions, editDay, selectDay) : child; });
  }
  function visit(node, sessions, editDay, selectDay) {
    if (Array.isArray(node)) { node.forEach(function (child) { visit(child, sessions, editDay, selectDay); }); return; }
    if (!node || !node.props) return;
    if (hasClass(node, 'timer-pop') && node.props['aria-label'] === 'Timer and work intervals') {
      node.props.children = replace(node.props.children, sessions, editDay, selectDay);
      return;
    }
    visit(node.props.children, sessions, editDay, selectDay);
  }
  A.TodoTimer = function TimerWithDayGroups(props) {
    var editing = U.useState(null);
    var node = Original(props);
    visit(node, Array.isArray(props.b.sessions) ? props.b.sessions : [], editing[0], editing[1]);
    return node;
  };
})();
