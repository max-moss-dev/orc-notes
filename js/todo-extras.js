window.App = window.App || {};
/* To-do schedule and icon: the "Schedule…" and "Icon…" items of a to-do's context menu, their dialogs, the icon beside
   the to-do and the line under it. Reminders themselves run in schedule.js; repeating runs in repeat.js. */
(function () {
  var A = App, S = A.store, U = window.OrcUI, h = U.html, orc = window.orc || {};
  var SF = { idea: 'lightbulb.fill', info: 'info.circle.fill', warning: 'exclamationmark.triangle.fill', check: 'checkmark.circle.fill',
    star: 'star.fill', zap: 'bolt.fill', flag: 'flag.fill', pin: 'pin.fill', bookmark: 'bookmark.fill', heart: 'heart.fill',
    bell: 'bell.fill', quote: 'quote.opening', lock: 'lock.fill', fire: 'flame.fill', sparkles: 'sparkles', note: 'note.text' };
  function two(n) { return n < 10 ? '0' + n : '' + n; }
  function prevent(e) { e.preventDefault(); }
  function find(blockId) {
    for (var i = 0; i < S.pages.length; i++) {
      var b = S.pages[i].blocks.find(function (x) { return x.id === blockId; });
      if (b) return { page: S.pages[i], block: b };
    }
    return null;
  }

  /* The line under a to-do: its schedule, then the Productive details. */
  A.rowMeta = function (b) {
    var out = [], s = b.type === 'todo' && A.schedule ? A.schedule.of(b) : null;
    if (s) {
      var again = A.repeat ? A.repeat.labelOf(b) : '';
      out.push('Scheduled ' + A.schedule.when(s.at) + (again ? ' · repeats ' + again : '') + (A.sounds && s.sound !== 'none' ? ' · alarm ' + A.sounds.name(s.sound) : ''));
    }
    var p = b.productive && A.productive && A.productive.line ? A.productive.line(b.productive) : '';
    if (p) out.push(p);
    return out.length ? out.join('  ·  ') : null;
  };
  A.rowLate = function (b) {
    var s = b.type === 'todo' && !b.checked && A.schedule ? A.schedule.of(b) : null;
    if (s && s.at < Date.now() && !b.startedAt) return true;
    return !!(b.productive && A.productive && A.productive.late && A.productive.late(b.productive));
  };

  /* Start from the notch: open the page, start the timer. */
  if (A.schedule) A.schedule.start = function (blockId) {
    var found = find(blockId); if (!found) return;
    A.act.select(found.page.id);
    if (!found.block.startedAt && !found.block.checked) A.timer.toggle(found.page, found.block);
    if (A.act.focus) A.act.focus(found.block.id, 'end');
    A.setStatus('Started “' + ((found.block.text || '').trim() || 'To-do') + '”.');
  };

  /* ---------- Context menu ---------- */
  var Menu = A.SlashMenu;
  var paths = { schedule: 'M7 3v3M17 3v3M4 8h16M5 5h14v15H5zM12 12v3l2 1', icon: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7L12 3z' };
  function label(kind, text) { return h`<span class='menu-icon-label'><svg class='menu-icon' viewBox='0 0 24 24' aria-hidden='true'><path d=${paths[kind]}/></svg><span class='menu-label-text'>${text}</span></span>`; }
  function ask(type, b, e) {
    var r = e.currentTarget.getBoundingClientRect();
    S.menu = null; A.emit();
    window.dispatchEvent(new CustomEvent('notes:todo-extra', { detail: { type: type, blockId: b.id, left: r.left, top: r.bottom } }));
  }
  /* The context menu's own element; other wrappers return it inside a fragment next to their dialogs. */
  function byClass(node, name, depth) {
    if (!node || typeof node !== 'object' || (depth || 0) > 6) return null;
    if (Array.isArray(node)) { for (var i = 0; i < node.length; i++) { var f = byClass(node[i], name, (depth || 0) + 1); if (f) return f; } return null; }
    var props = node.props || {};
    if (typeof props.class === 'string' && (' ' + props.class + ' ').indexOf(' ' + name + ' ') !== -1) return node;
    return byClass(props.children, name, (depth || 0) + 1);
  }
  function menuNode(node) { return byClass(node, 'context-menu'); }
  A.findByClass = byClass;
  A.SlashMenu = function ContextMenuWithExtras() {
    var node = Menu(), menu = S.menu, page = A.act.active();
    var b = node && menu && menu.ctx && page && page.blocks.find(function (x) { return x.id === menu.id; });
    var list = b && b.type === 'todo' ? menuNode(node) : null;
    if (!list) return node;
    list.props.children = [
      h`<button key='todo-schedule' type='button' role='menuitem' onMouseDown=${prevent} onClick=${function (e) { ask('schedule', b, e); }}>${label('schedule', b.schedule ? 'Edit schedule' : 'Schedule…')}</button>`,
      h`<button key='todo-icon' type='button' role='menuitem' onMouseDown=${prevent} onClick=${function (e) { ask('icon', b, e); }}>${label('icon', b.todoIcon ? 'Change icon' : 'Icon…')}</button>`
    ].concat(list.props.children || []);
    return node;
  };

  /* ---------- Dialogs ---------- */
  function useDismiss(ref, open, close) {
    U.useEffect(function () {
      if (!open) return;
      function outside(e) { if (ref.current && !ref.current.contains(e.target)) close(); }
      function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }
      document.addEventListener('mousedown', outside); document.addEventListener('keydown', key, true);
      return function () { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key, true); };
    }, [open]);
  }
  function dateValue(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function timeValue(d) { return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function setting(id, fallback) { var v = orc.settings && orc.settings.get ? orc.settings.get(id) : null; return v == null ? fallback : v; }

  function ScheduleDialog(props) {
    var found = find(props.blockId), b = found && found.block, s = b && b.schedule || {};
    var start = s.at ? new Date(Number(s.at)) : (function () { var d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); return d; })();
    var ds = U.useState(dateValue(start)), date = ds[0], setDate = ds[1];
    var ts = U.useState(timeValue(start)), time = ts[0], setTime = ts[1];
    var rp = U.useState(A.repeat.days(b)), days = rp[0], setDays = rp[1];
    var ls = U.useState(s.lead == null ? '' : String(s.lead)), lead = ls[0], setLead = ls[1];
    var ns = U.useState(s.notify == null ? setting('scheduleNotify', true) !== false : !!s.notify), notify = ns[0], setNotify = ns[1];
    var defSound = setting('scheduleSound', 'chime') || 'chime';
    var ss = U.useState(s.sound || ''), sound = ss[0], setSound = ss[1];
    var vs = U.useState(0), version = vs[0], setVersion = vs[1];
    var stopPreview = U.useRef(null), fileRef = U.useRef(null);
    U.useEffect(function () { return function () { if (stopPreview.current) stopPreview.current(); }; }, []);
    function preview() {
      if (stopPreview.current) { stopPreview.current(); stopPreview.current = null; return; }
      var stop = A.sounds.play(sound || defSound, { loop: false });
      stopPreview.current = stop; setTimeout(function () { if (stopPreview.current === stop) stopPreview.current = null; }, 3000);
    }
    function addSound(e) {
      var file = e.target.files && e.target.files[0]; e.target.value = '';
      if (!file) return;
      A.sounds.add(file).then(function (id) { setSound(id); setVersion(version + 1); A.setStatus('Sound added: ' + A.sounds.name(id) + '.'); })
        .catch(function (err) { setError(err.message); A.setStatus('Sound not added: ' + err.message, true); });
    }
    var es = U.useState(''), error = es[0], setError = es[1];
    var ref = U.useRef(null);
    useDismiss(ref, true, props.close);
    if (!b) return null;
    function minutes(text, name) {
      if (!String(text).trim()) return undefined;
      var n = Number(text);
      if (!isFinite(n) || n < 0 || n > 10080) throw new Error(name + ' must be between 0 and 10080 minutes.');
      return n;
    }
    function save(e) {
      e.preventDefault();
      try {
        var at = new Date(date + 'T' + time).getTime();
        if (!isFinite(at)) throw new Error('Pick a date and a time.');
        var chosen = A.repeat.clean(days);
        if (chosen.length) at = A.repeat.align(at, chosen, at);
        var next = { at: at };
        if (chosen.length) next.repeat = { days: chosen };
        var l = minutes(lead, 'Notch time'); if (l !== undefined) next.lead = l;
        if (notify !== (setting('scheduleNotify', true) !== false)) next.notify = notify;
        if (sound) next.sound = sound;
        b.schedule = next; A.act.touch(found.page);
        A.setStatus('Scheduled for ' + A.schedule.when(at) + (chosen.length ? ' · repeats ' + A.repeat.label(chosen) : '') + '.'); props.close();
      } catch (err) { setError(err.message); }
    }
    var defLead = setting('scheduleLeadMinutes', 10);
    return h`<section ref=${ref} class='timer-pop limit-dialog todo-extra-dialog' role='dialog' aria-label='Schedule to-do' style=${{ top: props.top + 'px', left: props.left + 'px' }}>
      <div class='timer-pop-head'><h2>Schedule</h2><button type='button' class='timer-pop-close' aria-label='Close' onClick=${props.close}>×</button></div>
      <form class='timer-edit' onSubmit=${save}>
        <div class='limit-duration-fields'>
          <label>Date<input type='date' required value=${date} onInput=${function (e) { setDate(e.target.value); setError(''); }} /></label>
          <label>Time<input type='time' required value=${time} onInput=${function (e) { setTime(e.target.value); setError(''); }} /></label>
        </div>
        <${A.RepeatPicker} days=${days} onChange=${setDays} />
        <label class='todo-extra-row'>Show in the notch<input type='number' min='0' max='10080' step='1' placeholder=${String(defLead)} value=${lead} onInput=${function (e) { setLead(e.target.value); }} /><span>min before</span></label>
        <label class='todo-extra-row'>Alarm sound<select value=${sound} onChange=${function (e) { setSound(e.target.value); }}>
          <option value=''>${'Default (' + A.sounds.name(defSound) + ')'}</option>
          ${A.sounds.list().map(function (x) { return h`<option key=${x.id} value=${x.id}>${x.name}</option>`; })}
        </select><button type='button' class='btn todo-extra-play' title='Play the sound' aria-label='Play the sound' onClick=${preview}>▶</button></label>
        <div class='todo-extra-row'><button type='button' class='btn' onClick=${function () { if (fileRef.current) fileRef.current.click(); }}>Add your own sound…</button><span>mp3, m4a, wav · up to 1.5 MB</span>
          <input ref=${fileRef} type='file' accept='audio/*,.mp3,.m4a,.wav,.aac,.ogg,.aiff' hidden onChange=${addSound} /></div>
        ${sound && sound.indexOf('c-') === 0 ? h`<div class='todo-extra-row'><button type='button' class='btn' onClick=${function () { A.sounds.remove(sound); setSound(''); setVersion(version + 1); A.setStatus('Sound removed.'); }}>Remove “${A.sounds.name(sound)}”</button></div>` : null}
        <label class='todo-extra-row'><input type='checkbox' checked=${notify} onChange=${function (e) { setNotify(e.target.checked); }} />Also send a notification when it starts</label>
        <p>Empty fields use the defaults in Settings → App settings → Notes. A repeating task opens again on the next chosen day when you finish it.</p>
        ${error ? h`<div class='timer-error' role='alert'>${error}</div>` : null}
        <div class='timer-edit-actions'><button type='submit' class='btn'>Save</button>${b.schedule ? h`<button type='button' class='btn' onClick=${function () { delete b.schedule; A.act.touch(found.page); A.setStatus('Schedule removed.'); props.close(); }}>Remove</button>` : null}<button type='button' class='btn' onClick=${props.close}>Cancel</button></div>
      </form>
    </section>`;
  }

  function Dialogs() {
    var st = U.useState(null), open = st[0], setOpen = st[1];
    U.useEffect(function () {
      function show(e) {
        var d = e.detail || {};
        if (d.type === 'icon') { window.dispatchEvent(new CustomEvent('notes:icon-pick', { detail: { kind: 'todo', id: d.blockId, left: d.left, top: d.top } })); return; }
        setOpen({ type: d.type, blockId: d.blockId, left: Math.max(8, Math.min(d.left || 8, innerWidth - 328)), top: Math.max(8, Math.min((d.top || 8) + 6, innerHeight - 380)) });
      }
      window.addEventListener('notes:todo-extra', show);
      return function () { window.removeEventListener('notes:todo-extra', show); };
    }, []);
    if (!open) return null;
    var close = function () { setOpen(null); };
    return h`<${ScheduleDialog} key=${'s' + open.blockId} ...${open} close=${close} />`;
  }
  var root = document.createElement('div'); root.className = 'todo-extra-root';
  document.body.appendChild(root);
  U.render(h`<${Dialogs} />`, root);

  /* Clicking the schedule line of a to-do (one with no Productive task) edits the schedule. */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('.block.todo[data-meta]');
    if (!el || e.button) return;
    var r = el.getBoundingClientRect(); if (r.bottom - e.clientY > 18) return;
    var found = find(el.getAttribute('data-id')); if (!found || found.block.productive || !found.block.schedule) return;
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('notes:todo-extra', { detail: { type: 'schedule', blockId: found.block.id, left: e.clientX - 40, top: r.bottom } }));
  }, true);

  /* ---------- The icon beside a to-do ---------- */
  var Marks = A.Marks;
  /* Placed from the row's position on screen, so it does not matter which element ends up holding the icons. */
  function placeIcons() {
    document.querySelectorAll('.todo-icon[data-icon-for]').forEach(function (m) {
      var row = A.dom.byId(m.getAttribute('data-icon-for')), parent = m.offsetParent;
      if (!row || !parent) { m.style.visibility = 'hidden'; return; }
      var r = row.getBoundingClientRect(), p = parent.getBoundingClientRect(), cs = getComputedStyle(row);
      var left = r.left - p.left + parent.scrollLeft + (parseFloat(cs.paddingLeft) || 0) - 1;
      var top = r.top - p.top + parent.scrollTop + (parseFloat(cs.paddingTop) || 0) + ((parseFloat(cs.lineHeight) || 22) - 18) / 2;
      m.style.visibility = ''; m.style.left = left + 'px'; m.style.top = top + 'px';
    });
  }
  function TodoIcons(props) {
    U.useLayoutEffect(function () { placeIcons(); var f = requestAnimationFrame(placeIcons); return function () { cancelAnimationFrame(f); }; });
    return props.page.blocks.filter(function (b) { return b.type === 'todo' && b.todoIcon; }).map(function (b) {
      var icon = b.todoIcon;
      return h`<button key=${b.id + ':ticon'} type='button' class='todo-icon' data-icon-for=${b.id} title='Change icon' aria-label='Change to-do icon'
        onMouseDown=${prevent} onClick=${function (e) { A.pickIcon('todo', b.id, e.currentTarget); }}>${A.icons ? A.icons.view(icon) : null}</button>`;
    });
  }
  A.Marks = function MarksWithIcons(props) {
    var node = Marks(props), box = byClass(node, 'marks') || node;
    box.props.children = [box.props.children, h`<${TodoIcons} key='todo-icons' page=${props.page} />`];
    return node;
  };
  window.addEventListener('resize', placeIcons);
  /* A Start pressed in the notch before this tab finished loading. */
  A.subscribe(function () { if (S.loaded && A.schedule && A.schedule.takeStart) A.schedule.takeStart(); });
  setInterval(function () { if (S.loaded && A.schedule && A.schedule.publish) A.schedule.publish(); placeIcons(); }, 30000);
})();
