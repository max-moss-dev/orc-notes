window.App = window.App || {};
(function () {
  var selector = '.priority-badge,.todo-time,.task-limit-button,.g-timer,.timer-left-stop';
  var key = 'notes-info-seen', line, mark, text, target = null, savedTitle = null;
  function persistence(storage) {
    var seen = false;
    function read() {
      try { seen = seen || storage.getItem(key) === '1'; } catch (error) {}
      return seen;
    }
    return {
      seen: read,
      acknowledge: function () {
        seen = true;
        try { storage.setItem(key, '1'); } catch (error) {}
      }
    };
  }
  var storage;
  try { storage = window.localStorage; } catch (error) { storage = null; }
  var remembered = persistence(storage);
  App.infoMarker = {createPersistence:persistence};
  function updateMarker() {
    if (!mark || !line) return;
    var empty = !(text && text.textContent);
    line.hidden = empty;
    mark.hidden = empty;
    mark.classList.toggle('is-new', !remembered.seen());
  }
  function acknowledge() {
    remembered.acknowledge();
    updateMarker();
  }
  function ensure() {
    if (line && line.isConnected) return;
    line = document.createElement('div'); line.className = 'notes-info'; line.hidden = true;
    mark = document.createElement('span'); mark.className = 'notes-info-mark'; mark.textContent = '?';
    mark.setAttribute('aria-hidden', 'true');
    text = document.createElement('span'); text.className = 'notes-info-text'; text.id = 'notes-info-text';
    text.setAttribute('role', 'status'); text.setAttribute('aria-live', 'polite');
    line.appendChild(mark); line.appendChild(text); document.body.appendChild(line);
    mark.addEventListener('pointerenter', acknowledge);
    mark.addEventListener('pointerdown', acknowledge);
    mark.addEventListener('click', acknowledge);
    updateMarker();
  }
  function label(el) {
    if (el.classList.contains('priority-badge')) return el.getAttribute('aria-label') || el.getAttribute('title') || '';
    if (el.classList.contains('todo-time')) return 'Work intervals and timer options';
    return el.getAttribute('title') || el.getAttribute('aria-label') || '';
  }
  function clear() {
    if (target && savedTitle !== null && target.isConnected && !target.hasAttribute('title')) target.setAttribute('title', savedTitle);
    if (target && target.getAttribute('aria-describedby') === 'notes-info-text') target.removeAttribute('aria-describedby');
    target = null; savedTitle = null;
    if (text) text.textContent = '';
    updateMarker();
  }
  function show(el) {
    if (!el) return;
    ensure();
    if (target === el && text.textContent) return;
    clear();
    var message = label(el); if (!message) return;
    target = el; savedTitle = el.hasAttribute('title') ? el.getAttribute('title') : null;
    if (savedTitle !== null) el.removeAttribute('title');
    if (!el.hasAttribute('aria-describedby')) el.setAttribute('aria-describedby', text.id);
    text.textContent = message;
    updateMarker();
  }
  function matched(node) { return node && node.closest ? node.closest(selector) : null; }
  document.addEventListener('pointerover', function (event) { var el = matched(event.target); if (el && !el.contains(event.relatedTarget)) show(el); });
  document.addEventListener('pointerout', function (event) {
    if (!target || !target.contains(event.target) || target.contains(event.relatedTarget)) return;
    if (line && event.relatedTarget && line.contains(event.relatedTarget)) return;
    if (!target.contains(document.activeElement)) clear();
  });
  document.addEventListener('focus', function (event) { var el = matched(event.target); if (el) show(el); }, true);
  document.addEventListener('blur', function (event) { if (target && target.contains(event.target)) clear(); }, true);
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') clear(); }, true);
  document.addEventListener('pointerdown', function (event) {
    if (mark && (event.target === mark || mark.contains(event.target))) { acknowledge(); return; }
    clear();
  }, true);
  document.addEventListener('scroll', clear, true);
  window.addEventListener('resize', clear);
  window.addEventListener('storage', function (event) { if (event.key === key || event.key === null) updateMarker(); });
  window.addEventListener('pageshow', updateMarker);
  document.addEventListener('pointerout', function (event) {
    if (line && line.contains(event.target) && !line.contains(event.relatedTarget) && !(target && target.contains(event.relatedTarget)) && !(target && target.contains(document.activeElement))) clear();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure); else ensure();
})();
