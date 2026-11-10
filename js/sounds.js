window.App = window.App || {};
/* Alarm sounds, for scheduled to-dos. Loaded by the main page and island.html.
   Built-in sounds are drawn with Web Audio (no files); the user can add their own audio files, kept in localStorage
   ('notes.sounds.custom') so both pages can play them. play(id) loops until the returned stop() is called. */
(function () {
  var A = App, CUSTOM = 'notes.sounds.custom', MAX_BYTES = 1500000;
  var BUILT_IN = [
    { id: 'chime', name: 'Chime' }, { id: 'bell', name: 'Bell' }, { id: 'digital', name: 'Digital' },
    { id: 'marimba', name: 'Marimba' }, { id: 'rise', name: 'Rise' }, { id: 'soft', name: 'Soft pulse' }, { id: 'none', name: 'No sound' }
  ];
  var ctx = null;
  function audio() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx) ctx = new C();
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    return ctx;
  }
  function tone(c, at, freq, length, type, gain) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain || 0.3, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + length + 0.05);
  }
  /* One round of each sound and how long it lasts before the next round starts. */
  var PATTERNS = {
    chime: [1.6, function (c, t) { tone(c, t, 880, 0.9); tone(c, t + 0.22, 1318.5, 1.1); }],
    bell: [2.2, function (c, t) { tone(c, t, 660, 1.8, 'sine', 0.32); tone(c, t, 1320, 1.2, 'sine', 0.12); tone(c, t, 1980, 0.7, 'sine', 0.06); }],
    digital: [1.4, function (c, t) { for (var i = 0; i < 4; i++) tone(c, t + i * 0.13, 1046.5, 0.08, 'square', 0.12); }],
    marimba: [1.8, function (c, t) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(c, t + i * 0.12, f, 0.45, 'triangle', 0.32); }); }],
    rise: [2, function (c, t) { [392, 493.88, 587.33, 783.99, 987.77].forEach(function (f, i) { tone(c, t + i * 0.1, f, 0.35, 'sine', 0.25); }); }],
    soft: [2.5, function (c, t) { tone(c, t, 523.25, 1.6, 'sine', 0.18); tone(c, t + 0.05, 784, 1.4, 'sine', 0.08); }]
  };

  function custom() { try { var v = JSON.parse(localStorage.getItem(CUSTOM)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function list() { return BUILT_IN.slice(0, -1).concat(custom().map(function (s) { return { id: s.id, name: s.name, custom: true }; })).concat(BUILT_IN.slice(-1)); }
  function name(id) { var s = list().find(function (x) { return x.id === id; }); return s ? s.name : 'Chime'; }

  /* Plays a sound; loops (with `loop`) until stop() or `limit` seconds. Returns stop(). */
  function play(id, options) {
    options = options || {};
    var loop = !!options.loop, limit = (options.limit || 60) * 1000, stopped = false, timer = null, element = null;
    var own = custom().find(function (s) { return s.id === id; });
    function stop() {
      stopped = true; clearTimeout(timer);
      if (element) { try { element.pause(); } catch (e) {} element = null; }
    }
    if (id === 'none') return stop;
    if (own) {
      element = new Audio(own.data); element.loop = loop;
      Promise.resolve(element.play()).catch(function () {});
      timer = setTimeout(stop, loop ? limit : 30000);
      return stop;
    }
    var pattern = PATTERNS[id] || PATTERNS.chime, started = Date.now();
    (function round() {
      if (stopped) return;
      var c = audio(); if (!c) return;
      pattern[1](c, c.currentTime + 0.02);
      if (loop && Date.now() - started + pattern[0] * 1000 < limit) timer = setTimeout(round, pattern[0] * 1000);
    })();
    return stop;
  }

  /* Adds an audio file the user picked; resolves with its id. */
  function add(file) {
    return new Promise(function (resolve, reject) {
      var audioName = /\.(mp3|m4a|wav|aac|ogg|aiff?|caf)$/i.test(file && file.name || '');
      if (!file || !(/^audio\//.test(file.type) || audioName)) { reject(new Error('Pick an audio file (mp3, m4a, wav).')); return; }
      if (file.size > MAX_BYTES) { reject(new Error('The sound must be smaller than 1.5 MB.')); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var all = custom(), id = 'c-' + Date.now().toString(36);
        all.push({ id: id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'My sound', data: String(reader.result) });
        try { localStorage.setItem(CUSTOM, JSON.stringify(all)); } catch (e) { reject(new Error('Not enough room to keep this sound. Remove one first.')); return; }
        resolve(id);
      };
      reader.onerror = function () { reject(new Error('The file could not be read.')); };
      reader.readAsDataURL(file);
    });
  }
  function remove(id) {
    try { localStorage.setItem(CUSTOM, JSON.stringify(custom().filter(function (s) { return s.id !== id; }))); } catch (e) {}
  }
  A.sounds = { list: list, name: name, play: play, add: add, remove: remove };
})();
