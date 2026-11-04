window.App = window.App || {};
(function () {
  var A = App, S = A.store, U = window.OrcUI;
  function index(page) { var map = {}; page.blocks.forEach(function (b) { map[b.id] = b; }); return map; }
  function canContain(b) { return !!b && ['p','h1','h2','h3','todo','bul','num','quote','callout'].indexOf(b.type) !== -1; }
  function ancestors(b, map) {
    var out = [], seen = {}; seen[b.id] = true;
    while (b.parentId && map[b.parentId] && !seen[b.parentId]) { b = map[b.parentId]; seen[b.id] = true; out.push(b); }
    return out;
  }
  function descendants(page, id) { var map = index(page); return page.blocks.filter(function (b) { return ancestors(b,map).some(function (p) { return p.id === id; }); }); }
  function end(page,id) { var ids = new Set(descendants(page,id).map(function (b) { return b.id; })); ids.add(id); var last = -1; page.blocks.forEach(function (b,i) { if (ids.has(b.id)) last = i; }); return last + 1; }
  function visible(page) { var map = index(page); return page.blocks.filter(function (b) { return !ancestors(b,map).some(function (p) { return p.collapsed; }); }); }
  function add(page,parent,type) {
    if (!canContain(parent)) throw new Error('This block cannot contain nested blocks.');
    parent.collapsed = false; var b = A.blk(type || 'p',''); b.parentId = parent.id;
    page.blocks.splice(end(page,parent.id),0,b); A.act.touch(page); A.act.focus(b.id,'start'); return b;
  }
  A.tree = {index:index,ancestors:ancestors,descendants:descendants,visible:visible,add:add,end:end,canContain:canContain,toggle:function (page,b) { b.collapsed = !b.collapsed; A.act.touch(page); }};
  var remove = A.act.remove;
  A.act.remove = function (page,at) {
    var b = page.blocks[at]; if (!b) return;
    var children = descendants(page,b.id), ids = new Set(children.map(function (x) { return x.id; }));
    children.forEach(function (x) { if (x.type === 'img' && x.src) A.api.deleteImage(x.src).catch(function (e) { A.setStatus(e.message,true); }); });
    page.blocks = page.blocks.filter(function (x) { return !ids.has(x.id); }); remove(page,page.blocks.indexOf(b));
  };
  var insert = A.act.insert;
  A.act.insert = function (page,at,b) {
    var previous = page.blocks[at-1];
    if (previous) { if (!b.parentId && previous.parentId) b.parentId = previous.parentId; at = Math.max(at,end(page,previous.id)); }
    return insert(page,at,b);
  };
  var insertImage = A.act.insertImage;
  A.act.insertImage = function (page,afterId,src) {
    var parent = page.blocks.find(function (b) { return b.id === afterId; }); if (!parent) return insertImage(page,afterId,src);
    var b = A.blk('img','',false,src);
    if (parent.type === 'todo') { b.parentId = parent.id; parent.collapsed = false; } else if (parent.parentId) b.parentId = parent.parentId;
    page.blocks.splice(end(page,parent.id),0,b); A.act.touch(page); return b;
  };
  var touch = A.act.touch;
  A.act.touch = function (page) {
    var map = index(page);
    page.blocks.forEach(function (b) {
      if (!b.parentId) return;
      var seen = {}; seen[b.id] = true; var cur = b;
      while (cur.parentId) {
        if (!map[cur.parentId] || seen[cur.parentId]) { delete b.parentId; break; }
        cur = map[cur.parentId]; seen[cur.id] = true;
      }
    });
    return touch(page);
  };
  A.drag.moveTo = function (page,from,to) {
    var b = page.blocks[from]; if (!b) return false;
    to = Math.max(0,Math.min(Math.floor(to),page.blocks.length-1));
    var group = [b].concat(descendants(page,b.id)), target = page.blocks[to]; if (group.indexOf(target) !== -1) return false;
    var rest = page.blocks.filter(function (x) { return group.indexOf(x) === -1; }), at = rest.indexOf(target); if (to > from) at++;
    if (b.parentId) { var parent = page.blocks.find(function (x) { return x.id === b.parentId; }); var family = parent ? [parent].concat(descendants(page,parent.id)) : []; if (family.indexOf(target) === -1 || target === parent) delete b.parentId; }
    rest.splice.apply(rest,[at,0].concat(group)); page.blocks = rest; A.act.touch(page); return true;
  };
  var focus = A.act.focus;
  A.act.focus = function (id,pos) {
    var page = A.act.active(), b = page && page.blocks.find(function (x) { return x.id === id; });
    if (b) { var changed = false; ancestors(b,index(page)).forEach(function (p) { if (p.collapsed) { p.collapsed = false; changed = true; } }); if (changed) A.act.touch(page); }
    return focus(id,pos);
  };
  ['Block','ImageBlock','Divider','TableBlock'].forEach(function (name) {
    var Original = A[name];
    A[name] = function NestedBlock(props) {
      U.useLayoutEffect(function () { var el = A.dom.byId(props.b.id); if (!el) return; var depth = ancestors(props.b,index(props.page)).length; el.setAttribute('data-depth',String(depth)); el.style.setProperty('--nest-depth',String(depth)); });
      return U.html`<${Original} ...${props} />`;
    };
  });
  var place = A.placeMarks;
  A.placeNestedMarks = function () {
    place(); var page = A.act.active(); if (!page) return; var map = index(page);
    page.blocks.forEach(function (b) {
      var row = A.dom.byId(b.id); if (!row) return;
      var depth = ancestors(b,map).length; if (!depth && b.type !== 'todo') return;
      var textLeft = row.offsetLeft + (parseFloat(getComputedStyle(row).paddingLeft) || 0);
      document.querySelectorAll('.marks>[data-for=' + JSON.stringify(b.id) + ']').forEach(function (m) {
        var kind = m.getAttribute('data-k'), left = null;
        if (kind === 'todo') left = textLeft-25; else if (depth && kind === 'dot') left = row.offsetLeft-19; else if (depth && kind === 'num') left = row.offsetLeft-26; else if (depth && kind === 'bar') left = row.offsetLeft+2; else if (depth && kind === 'bulb') left = row.offsetLeft+14;
        if (left !== null && m.style.left !== left+'px') m.style.left = left+'px';
      });
    });
  };
})();