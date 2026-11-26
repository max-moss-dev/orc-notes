window.App = window.App || {};
(function () {
  const A = App;
  const endpoint = '/api/task-capture';

  async function request(options) {
    const backend = window.orc?.backend;
    if (!backend) throw new Error('Notes is unavailable.');
    const response = await backend.fetch(endpoint, options || {});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not save the task.');
    return data;
  }

  if (window.orc?.environment?.surface === 'island') {
    const form = document.getElementById('capture-form');
    if (!form) return;
    const toggle = document.getElementById('capture-toggle');
    const input = document.getElementById('capture-title');
    const submit = document.getElementById('capture-save');
    const status = document.getElementById('capture-status');
    let attempt = null;
    let pending = false;

    function show(open) {
      form.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        status.textContent = '';
        input.focus({preventScroll: true});
      }
    }
    toggle.addEventListener('click', () => {
      const picker = document.getElementById('task-switch-form');
      const cancelPicker = document.getElementById('cancel-task');
      if (form.hidden && picker && !picker.hidden && cancelPicker) {
        cancelPicker.click();
        if (!picker.hidden) return;
      }
      show(form.hidden);
    });
    form.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || pending) return;
      event.preventDefault();
      event.stopPropagation();
      show(false);
      toggle.focus({preventScroll: true});
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const title = input.value.trim();
      if (!title || pending) return;
      if (attempt?.title !== title) attempt = {id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), title};
      pending = true;
      submit.disabled = true;
      input.readOnly = true;
      status.textContent = 'Saving…';
      try {
        await request({method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(attempt)});
        attempt = null;
        input.value = '';
        show(false);
        status.textContent = 'Added to Inbox';
        status.classList.remove('capture-error');
        A.islandTransport?.post({source: 'notes-capture', type: 'available'}, 'main').catch(() => {});
      } catch (error) {
        status.textContent = error.message;
        status.classList.add('capture-error');
      } finally {
        pending = false;
        submit.disabled = false;
        input.readOnly = false;
      }
    });
    return;
  }

  let syncing = false;
  let repeat = false;
  async function sync() {
    if (!A.store.loaded) return;
    if (syncing) { repeat = true; return; }
    syncing = true;
    try {
      const {tasks} = await request();
      if (!Array.isArray(tasks) || !tasks.length) return;
      const seen = new Set(A.store.pages.flatMap(page => page.blocks.map(block => block.id)));
      const waiting = tasks.filter(task => !seen.has('capture-' + task.id));
      if (waiting.length) {
        const inbox = A.act.taskInbox();
        const blocks = waiting.map(task => ({...A.blk('todo', task.title), id: 'capture-' + task.id}));
        const last = inbox.blocks[inbox.blocks.length - 1];
        const beforeBlank = last && last.type === 'p' && !last.parentId && !last.text.trim();
        inbox.blocks.splice(inbox.blocks.length - (beforeBlank ? 1 : 0), 0, ...blocks);
        A.act.touch(inbox);
      } else {
        A.save();
      }
      A.flush();
    } catch (error) {
      A.setStatus('Could not load captured tasks: ' + error.message, true);
    } finally {
      syncing = false;
      if (repeat) { repeat = false; void sync(); }
    }
  }
  A.taskCapture = {sync};
  A.islandTransport?.on(event => {
    if (event?.data?.source === 'notes-capture' && event.data.type === 'available') void sync();
  });
  window.addEventListener('pageshow', () => void sync());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync();
  });
})();
