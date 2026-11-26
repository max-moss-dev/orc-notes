window.App = window.App || {};
(function () {
  const A = App, S = A.store;
  const {html: h, useState, useEffect, useRef} = window.OrcUI;

  function title(page) { return page.title.trim() || 'Untitled'; }

  function rows() {
    return S.pages.flatMap(page => {
      const priorities = A.priorities ? A.priorities.states(page) : {};
      return page.blocks.filter(block => block.type === 'todo' && (block.text || '').trim()).map(block => ({
        page, block, priority: A.priorities?.number(block),
        next: priorities[block.id] === 'next',
        scheduled: Number(block.schedule?.at) || 0,
      }));
    }).sort((a, b) => Number(b.next) - Number(a.next)
      || (a.priority ?? Infinity) - (b.priority ?? Infinity)
      || (a.scheduled || Infinity) - (b.scheduled || Infinity));
  }

  function openNote({page, block}) {
    A.act.select(page.id);
    A.act.focus(block.id, 'end');
  }

  function complete({page, block}) {
    block.checked = !block.checked;
    if (block.checked) A.timer.stopBlock(block);
    A.act.touch(page);
  }

  function taskRow(item) {
    const {page, block, scheduled, priority, next} = item;
    const name = block.text.trim();
    const detail = [
      block.pausedAt ? 'Paused' : null,
      scheduled && A.schedule?.when ? A.schedule.when(scheduled) : null,
      A.repeat?.labelOf(block) || null,
    ].filter(Boolean).join(' · ');
    return h`<li key=${block.id} class=${'planning-row' + (block.checked ? ' is-done' : '')}>
      <label class='planning-checkbox'>
        <input type='checkbox' checked=${!!block.checked} aria-label=${(block.checked ? 'Reopen ' : 'Complete ') + name}
          onChange=${() => complete(item)} />
      </label>
      <button type='button' class='planning-task' title=${name} onClick=${() => openNote(item)}>
        <span>${name}</span>${detail ? h`<small>${detail}</small>` : null}
      </button>
      ${!block.checked && priority != null ? h`<span class=${'planning-priority' + (next ? ' is-next' : '')}>${next ? 'Next' : '#' + priority}</span>` : null}
      ${!block.checked ? h`<button type='button' class='btn planning-start' aria-label=${(block.pausedAt ? 'Resume ' : 'Start ') + name}
        onClick=${() => A.timer.toggle(page, block)}>${block.pausedAt ? 'Resume' : 'Start'}</button>` : null}
    </li>`;
  }

  function groupedRows(items) {
    const groups = new Map();
    for (const item of items) {
      const id = item.page.id;
      if (!groups.has(id)) groups.set(id, {page: item.page, items: []});
      groups.get(id).items.push(item);
    }
    return h`<div class='planning-groups'>${[...groups.values()].map(({page, items}) => {
      const tone = [...page.id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 3;
      return h`<section key=${page.id} class=${'planning-group tone-' + tone} aria-label=${title(page)}>
        <header class='planning-group-header'>
          <svg viewBox='0 0 24 24' aria-hidden='true'><rect x='5' y='4' width='14' height='16' rx='2'/><path d='M8 9h8M8 13h6'/></svg>
          <button type='button' onClick=${() => A.act.select(page.id)} title=${'Open ' + title(page)}>${title(page)}</button>
          <span class='planning-group-count'>${items.length}</span>
        </header>
        <ul>${items.map(taskRow)}</ul>
      </section>`;
    })}</div>`;
  }

  A.Tasks = function Tasks() {
    const [query, setQuery] = useState('');
    const [draft, setDraft] = useState('');
    const [when, setWhen] = useState('');
    const [days, setDays] = useState([]);
    const [target, setTarget] = useState('');
    const [showDone, setShowDone] = useState(false);
    const [note, setNote] = useState('');
    const fileRef = useRef(null);
    const [, tick] = useState(0);
    const current = A.taskPauses.current();
    const running = !!current?.block.startedAt;
    useEffect(() => {
      if (!running) return;
      const timer = setInterval(() => tick(n => n + 1), 1000);
      return () => clearInterval(timer);
    }, [running]);

    const search = query.trim().toLowerCase();
    const all = rows();
    const visible = all.filter(({page, block}) => !search
      || (block.text + ' ' + title(page)).toLowerCase().includes(search));
    const ready = visible.filter(({block}) => !block.checked && current?.block !== block);
    const done = visible.filter(({block}) => block.checked);
    const selectedTarget = A.act.find(target)?.id || '';

    function add(event) {
      event.preventDefault();
      const text = draft.trim();
      if (!text) return;
      let at = when ? new Date(when).getTime() : 0;
      const repeat = at && isFinite(at) ? A.repeat.clean(days) : [];
      if (repeat.length) at = A.repeat.align(at, repeat, at);
      const page = A.act.find(selectedTarget) || A.act.taskInbox();
      const last = page.blocks[page.blocks.length - 1];
      const beforeBlank = last && last.type === 'p' && !last.parentId && !last.text.trim();
      const block = A.blk('todo', text);
      if (at && isFinite(at)) {
        block.schedule = {at};
        if (repeat.length) block.schedule.repeat = {days: repeat};
      }
      A.act.insert(page, page.blocks.length - (beforeBlank ? 1 : 0), block);
      setNote(block.schedule && A.schedule?.when
        ? 'Reminder set for ' + A.schedule.when(at) + (repeat.length ? ' · repeats ' + A.repeat.label(repeat) : '') + '.' : '');
      setDraft(''); setWhen(''); setDays([]);
    }

    function exportIcs() {
      try { setNote('Exported ' + A.calendar.exportAll() + ' task(s) to notes-tasks.ics.'); }
      catch (error) { setNote(error.message || String(error)); }
    }

    function importIcs(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      A.calendar.importFile(file).then(r => {
        setNote(r.total ? 'Imported ' + r.added + ' event(s) to Inbox' + (r.skipped ? ', skipped ' + r.skipped + ' (past or already added).' : '.') : 'No events found in this file.');
      }).catch(error => setNote('Could not import: ' + (error.message || error)));
    }

    return h`<main class='planning'>
      <div class='planning-inner'>
        <header class='planning-header'>
          <button type='button' class='btn toggle' aria-label='Show notes sidebar'
            onClick=${() => { S.sideOpen = !S.sideOpen; A.emit(); }}>Pages</button>
          <h1>Tasks</h1>
          <input type='search' class='search' placeholder='Find a task or note' aria-label='Find a task or note'
            value=${query} onInput=${event => setQuery(event.target.value)} />
        </header>

        <form class='planning-capture' onSubmit=${add}>
          <input type='text' class='search' aria-label='New task' placeholder='What needs doing?' required maxlength='240'
            value=${draft} onInput=${event => setDraft(event.target.value)} />
          <input type='datetime-local' aria-label='Remind at (optional)' title='Time for the task (optional): a reminder appears in the notch and as a notification'
            value=${when} onInput=${event => setWhen(event.target.value)} />
          <select aria-label='Save task to note' value=${selectedTarget} onChange=${event => setTarget(event.target.value)}>
            <option value=''>Inbox</option>
            ${S.pages.filter(page => !page.productive && !page.taskInbox && page.title.toLowerCase().trim() !== 'inbox')
              .map(page => h`<option key=${page.id} value=${page.id}>${title(page)}</option>`)}
          </select>
          <button type='submit' class='btn planning-add' disabled=${!draft.trim()}>Add task</button>
          <${A.RepeatPicker} days=${days} disabled=${!when} onChange=${setDays} />
        </form>

        <div class='planning-tools'>
          <button type='button' class='btn' onClick=${exportIcs}>Export .ics</button>
          <button type='button' class='btn' onClick=${() => fileRef.current && fileRef.current.click()}>Import .ics</button>
          <input ref=${fileRef} type='file' accept='.ics,text/calendar' aria-label='Import calendar file' onChange=${importIcs} />
          <span class='hint' role='status' aria-live='polite'>${note || 'Pick a date and time to repeat a task on chosen weekdays. Calendar: export scheduled tasks or import events from a .ics file.'}</span>
        </div>

        ${current ? h`<section class='planning-current' aria-label='Current task'>
          <div>
            <p class='planning-state' data-paused=${running ? undefined : ''}>${running ? 'In progress' : 'Paused'}</p>
            <button type='button' class='planning-task' onClick=${() => openNote(current)}>
              <span>${current.block.text.trim() || 'To-do'}</span><small>${title(current.page)}</small>
            </button>
          </div>
          <div class='planning-timer'>
            <span>${A.timer.format(A.timer.totalMs(current.block), true)}</span>
            <button type='button' class='btn' onClick=${() => running
              ? A.taskPauses.pause(current.page, current.block) : A.taskPauses.resume(current.page, current.block)}>
              ${running ? 'Pause' : 'Resume'}
            </button>
            <button type='button' class='btn' onClick=${() => A.taskPauses.stop(current.page, current.block)}>Stop</button>
          </div>
        </section>` : null}

        <section class='planning-section'>
          <h2>Up next <span>${ready.length}</span></h2>
          ${ready.length ? groupedRows(ready)
            : h`<p class='planning-empty'>${search ? 'No open tasks match.' : 'No tasks queued. Add one above.'}</p>`}
        </section>

        ${done.length ? h`<section class='planning-section planning-completed'>
          <button type='button' class='planning-done-toggle' aria-expanded=${showDone}
            onClick=${() => setShowDone(!showDone)}>Completed <span>${done.length}</span><span aria-hidden='true'>${showDone ? '−' : '+'}</span></button>
          ${showDone ? groupedRows(done) : null}
        </section>` : null}
      </div>
    </main>`;
  };
})();
