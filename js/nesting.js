window.App = window.App || {};
(function () {
  var A = App, S = A.store, U = window.OrcUI;
  function index(page) {
    var map = {};
    page.blocks.forEach(function (b) { map[b.id] = b; });
    return map;
  }
  function ancestors(b, map) {
    var result = [], seen = {};
    seen[b.id] = true;
    while (b.parentId && map[b.parentId] && !seen[b.parentId]) {
      b = map[b.parentId]; seen[b.id] = true; result.push(b);
    }
    return result;
  }
  function descendants(page, id) {
    var map = index(page);
    return page.blocks.filter(function (b) { return ancestors(b, map).some(function (p) { return p.id === id; }); });
  }
  function end(page, id) {
    var ids = descendants(page, id).map(function (b) { return b.id; });
    ids.push(id);
    var last = -1;
    page.blocks.forEach(function (b, i) { if (ids.indexOf(b.id) !== -1) last = i; });
    return last + 1;
  }
  function visible(page) {
    var map = index(page);
    return page.blocks.filter(function (b) { return !ancestors(b, map).some(function (p) { return p.collapsed; }); });
  }
  function add(page, parent, type) {
    if (parent.type !== 'todo') throw new Error('Children can only be added to a to-do.');
    parent.collapsed = false;
    var b = A.blk(type, ''); b.parentId = parent.id;
    page.blocks.splice(end(page, parent.id), 0, b);
    A.act.touch(page); A.act.focus(b.id, 'start');
    return b;
  }
  function toggle(page, b) { b.collapsed = !b.collapsed; A.act.touch(page); }
  A.tree = { index: index, ancestors: ancestors, descendants: descendants, visible: visible, add: add, toggle: toggle, end: end };

  /* Keep structural edits atomic, including their undo entry. */
  var remove = A.act.remove;
  A.act.remove = function (page, at) {
    var b = page.blocks[at];
    if (!b) return;
    var children = descendants(page, b.id);
    children.forEach(function (child) {
      if (child.type === 'img' && child.src) A.api.deleteImage(child.src).catch(function (e) { A.setStatus('Could not delete an image: ' + e.message, true); });
    });
    var ids = children.map(function (child) { return child.id; });
    page.blocks = page.blocks.filter(function (child) { return ids.indexOf(child.id) === -1; });
    remove(page, page.blocks.indexOf(b));
  };
  var insert = A.act.insert;
  A.act.insert = function (page, at, b) {
    var previous = page.blocks[at - 1];
    if (previous) {
      if (!b.parentId && previous.parentId) b.parentId = previous.parentId;
      at = Math.max(at, end(page, previous.id));
    }
    return insert(page, at, b);
  };
  var insertImage = A.act.insertImage;
  A.act.insertImage = function (page, afterId, src) {
    var parent = page.blocks.find(function (b) { return b.id === afterId; });
    if (!parent) return insertImage(page, afterId, src);
    var b = A.blk('img', '', false, src);
    if (parent.type === 'todo') { b.parentId = parent.id; parent.collapsed = false; }
    else if (parent.parentId) b.parentId = parent.parentId;
    page.blocks.splice(end(page, parent.id), 0, b);
    A.act.touch(page); return b;
  };
  var touch = A.act.touch;
  A.act.touch = function (page) {
    var map = index(page);
    page.blocks.forEach(function (b) {
      if (b.parentId && (!map[b.parentId] || map[b.parentId].type !== 'todo' || ancestors(b, map).some(function (p) { return p.id === b.id; }))) delete b.parentId;
    });
    return touch(page);
  };
  A.drag.moveTo = function (page, from, to) {
    var b = page.blocks[from];
    if (!b) return false;
    to = Math.max(0, Math.min(Math.floor(to), page.blocks.length - 1));
    var children = descendants(page, b.id), group = [b].concat(children), target = page.blocks[to];
    if (group.indexOf(target) !== -1) return false;
    var rest = page.blocks.filter(function (item) { return group.indexOf(item) === -1; });
    var at = rest.indexOf(target);
    if (to > from) at++;
    if (b.parentId) {
      var parent = page.blocks.find(function (item) { return item.id === b.parentId; });
      var family = parent ? [parent].concat(descendants(page, parent.id)) : [];
      if (family.indexOf(target) === -1 || target === parent) delete b.parentId;
    }
    rest.splice.apply(rest, [at, 0].concat(group)); page.blocks = rest;
    A.act.touch(page); return true;
  };
  var focus = A.act.focus;
  A.act.focus = function (id, pos) {
    var page = A.act.active(), b = page && page.blocks.find(function (x) { return x.id === id; });
    if (b) {
      var changed = false;
      ancestors(b, index(page)).forEach(function (p) { if (p.collapsed) { p.collapsed = false; changed = true; } });
      if (changed) A.act.touch(page);
    }
    return focus(id, pos);
  };

  /* Apply depth before Marks measures each existing block. */
  ['Block', 'ImageBlock', 'Divider', 'TableBlock'].forEach(function (name) {
    var Original = A[name];
    A[name] = function NestedBlock(props) {
      U.useLayoutEffect(function () {
        var el = A.dom.byId(props.b.id); if (!el) return;
        var depth = ancestors(props.b, index(props.page)).length;
        el.setAttribute('data-depth', String(depth));
        el.style.setProperty('--nest-depth', String(depth));
      });
      return U.html`<${Original} ...${props} />`;
    };
  });
  var place = A.placeMarks;
  A.placeNestedMarks = function () {
    place();
    var page = A.act.active(); if (!page) return;
    var host = document.getElementById('blocks'); if (!host) return;
    var map = index(page);
    page.blocks.forEach(function (b) {
      var row = A.dom.byId(b.id); if (!row) return;
      var depth = ancestors(b, map).length;
      if (!depth && b.type !== 'todo') return;
      /* Active rows extend left, but their padding keeps the text stationary.
         Anchor the checkbox to that text origin at every nesting depth. */
      var textLeft = row.offsetLeft + (parseFloat(getComputedStyle(row).paddingLeft) || 0);
      var nodes = document.querySelectorAll('.marks>[data-for=' + JSON.stringify(b.id) + ']');
      Array.prototype.forEach.call(nodes, function (m) {
        var kind = m.getAttribute('data-k'), left = null;
        if (kind === 'todo') left = textLeft - 25;
        else if (depth && kind === 'dot') left = row.offsetLeft - 19;
        else if (depth && kind === 'num') left = row.offsetLeft - 26;
        else if (depth && kind === 'bar') left = row.offsetLeft + 2;
        else if (depth && kind === 'bulb') left = row.offsetLeft + 14;
        if (left !== null && m.style.left !== left + 'px') m.style.left = left + 'px';
      });
    });
  };
})();
