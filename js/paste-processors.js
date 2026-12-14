window.App = window.App || {};
(function () {
  var A = App;
  var fence = /^ {0,3}(`{3,}|~{3,})\s*(\S*)[^\n]*$/;
  var section = /^\s*==\s+(.+?)\s+==\s*$/;
  var rule = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;

  function pipeCells(line) {
    var cells = [''];
    var value = line.trim();
    if (!value) return null;
    var trailing = false;
    for (var i = 0; i < value.length; i++) {
      var c = value[i];
      trailing = false;
      if (c === '\\' && (value[i + 1] === '|' || value[i + 1] === '\\')) cells[cells.length - 1] += value[++i];
      else if (c === '|') { cells.push(''); trailing = true; }
      else cells[cells.length - 1] += c;
    }
    if (value[0] === '|') cells.shift();
    if (trailing) cells.pop();
    return cells.length > 1 ? cells.map(function (cell) { return cell.trim(); }) : null;
  }

  function markdownTable(lines, at) {
    var header = pipeCells(lines[at]);
    var separator = pipeCells(lines[at + 1] || '');
    if (!header || !separator || header.length !== separator.length || !separator.every(function (cell) { return /^:?-{3,}:?$/.test(cell); })) return null;
    var rows = [header], next = at + 2, cells;
    while (next < lines.length && (cells = pipeCells(lines[next])) && cells.length <= header.length) {
      while (cells.length < header.length) cells.push('');
      rows.push(cells);
      next++;
    }
    return { spec: { type: 'table', rows: rows }, next: next };
  }

  function spacedCells(line) {
    var cells = [], pieces = line.split(/([ \u00a0]{2,})/), index = 0;
    pieces.forEach(function (piece, i) {
      var text = i % 2 === 0 ? piece.trim() : '';
      if (text) cells.push({ text: text, at: index + piece.search(/\S/) });
      index += piece.length;
    });
    return cells;
  }

  function align(cells, header) {
    if (cells.length === header.length) return cells.map(function (cell) { return cell.text; });
    if (cells.length < 2 || cells.length > header.length) return null;
    var fields = header.map(function () { return ''; });
    var previous = -1;
    for (var cell of cells) {
      var nearest = header.reduce(function (best, field, index) {
        return Math.abs(field.at - cell.at) < Math.abs(header[best].at - cell.at) ? index : best;
      }, 0);
      if (nearest <= previous || (previous < 0 && nearest !== 0)) return null;
      fields[nearest] = cell.text;
      previous = nearest;
    }
    return fields;
  }

  function columns(lines, at) {
    var first = lines[at];
    var tabs = first.includes('\t');
    var header = tabs ? first.split('\t').map(function (cell) { return cell.trim(); }) : spacedCells(first);
    if (header.length < 2) return null;
    var rows = [tabs ? header : header.map(function (cell) { return cell.text; })], next = at + 1;
    while (next < lines.length && lines[next].trim() && !section.test(lines[next]) && !fence.test(lines[next])) {
      var line = lines[next];
      var row = tabs ? (line.includes('\t') ? line.split('\t').map(function (cell) { return cell.trim(); }) : null) : align(spacedCells(line), header);
      if (!row || row.length !== header.length) break;
      rows.push(row);
      next++;
    }
    if (rows.length === 1 && !tabs) return null;
    return { spec: { type: 'table', rows: rows }, next: next };
  }

  function markdownLine(line) {
    var text = line.trim();
    var heading = /^(#{1,6})[ \t]+(.+)$/.exec(text);
    if (heading) return { type: 'h' + Math.min(3, heading[1].length), text: heading[2].replace(/[ \t]+#+[ \t]*$/, '') };
    var label = section.exec(line);
    if (label) return { type: 'h2', text: label[1] };
    if (rule.test(line)) return { type: 'hr' };
    var task = /^(?:[-*+]\s+|\d+[.)]\s+)?\[([ xX])\](?:[ \t\u00a0]+|$)(.*)$/.exec(text);
    if (task) return { type: 'todo', text: task[2], checked: /x/i.test(task[1]) };
    var quote = /^>\s?(.*)$/.exec(text);
    if (quote) return { type: 'quote', text: quote[1] };
    var bullet = /^\+[ \t]+(.+)$/.exec(text);
    return bullet ? { type: 'bul', text: bullet[1] } : A.md.parse(text);
  }

  function parse(lines) {
    var out = [], structured = false, i = 0;
    while (i < lines.length) {
      var line = lines[i], start = fence.exec(line);
      if (start) {
        var close = new RegExp('^ {0,3}' + start[1][0] + '{' + start[1].length + ',}[ \\t]*$');
        var code = [];
        i++;
        while (i < lines.length && !close.test(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        out.push({ type: 'code', text: code.join('\n'), lang: A.hl.normalize(start[2]) || 'text' });
        structured = true;
        continue;
      }
      var table = markdownTable(lines, i);
      var spec = table ? table.spec : markdownLine(line);
      if (!spec && line.trim() && i + 1 < lines.length && /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[i + 1])) {
        spec = { type: lines[i + 1].trim()[0] === '=' ? 'h1' : 'h2', text: line.trim() };
        i++;
      }
      if (!spec && line.trim()) {
        table = columns(lines, i);
        if (table) spec = table.spec;
      }
      if (spec) {
        structured = true;
        if (spec.type === 'quote' && i > 0 && /^\s*>/.test(lines[i - 1]) && out.length && out[out.length - 1].type === 'quote') out[out.length - 1].text += '\n' + spec.text;
        else out.push(spec);
      } else if (line.trim()) {
        out.push({ type: 'p', text: line });
      }
      i = table ? table.next : i + 1;
    }
    return structured ? out : null;
  }

  function insert(page, block, start, end, specs, linkBlock) {
    var prefix = block.text.slice(0, start), suffix = block.text.slice(end);
    var at = A.tree.end(page, block.id);
    var index = page.blocks.indexOf(block);
    var canReplace = block.type === 'p' && !prefix && at === index + 1;
    var parent = block.parentId;
    var blocks = specs.map(function (spec) {
      var next = spec.type === 'p' && linkBlock(spec.text);
      if (!next) {
        next = A.blk(spec.type, spec.text || '', spec.checked);
        if (spec.rows) next.rows = spec.rows;
        if (spec.lang) next.lang = spec.lang;
      }
      return next;
    });
    if (suffix || A.isObj(blocks[blocks.length - 1].type)) blocks.push(A.blk('p', suffix));
    if (parent) blocks.forEach(function (next) { next.parentId = parent; });
    if (canReplace) {
      blocks[0].id = block.id;
      blocks[0].rev = (block.rev || 0) + 1;
      page.blocks.splice(index, 1, ...blocks);
    } else {
      block.text = prefix;
      block.rev = (block.rev || 0) + 1;
      page.blocks.splice(at, 0, ...blocks);
    }
    var last = blocks[blocks.length - 1];
    A.store.menu = null;
    A.store.focus = { id: last.id, pos: suffix ? 'start' : 'end' };
    A.act.touch(page);
    return blocks;
  }

  A.pasteProcessors = { parse: parse, insert: insert };
})();
