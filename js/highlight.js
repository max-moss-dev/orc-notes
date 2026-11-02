window.App = window.App || {};
(function () {
  var A = App, BS = String.fromCharCode(92), DQ = String.fromCharCode(34), SQ = String.fromCharCode(39), BT = String.fromCharCode(96);
  /* Pattern text uses ~ for a backslash, ¤ for a double quote, ¨ for a single quote and ¦ for a backtick. */
  function E(s) { return s.split('~').join(BS).split('¤').join(DQ).split('¨').join(SQ).split('¦').join(BT); }
  var LANGS = [{ k: 'text', label: 'Plain text' }, { k: 'js', label: 'JavaScript' }, { k: 'ts', label: 'TypeScript' }, { k: 'py', label: 'Python' }, { k: 'html', label: 'HTML' }, { k: 'css', label: 'CSS' }, { k: 'json', label: 'JSON' }, { k: 'sh', label: 'Shell' }, { k: 'sql', label: 'SQL' }, { k: 'md', label: 'Markdown' }, { k: 'rust', label: 'Rust' }, { k: 'go', label: 'Go' }, { k: 'c', label: 'C / C++' }];
  var ALIAS = { javascript: 'js', jsx: 'js', mjs: 'js', typescript: 'ts', tsx: 'ts', python: 'py', python3: 'py', xml: 'html', svg: 'html', scss: 'css', bash: 'sh', zsh: 'sh', shell: 'sh', console: 'sh', markdown: 'md', rs: 'rust', golang: 'go', cpp: 'c', 'c++': 'c', cc: 'c', h: 'c', plain: 'text', txt: 'text', plaintext: 'text' };
  function normalize(s) {
    s = String(s || '').trim().toLowerCase();
    if (ALIAS[s]) s = ALIAS[s];
    return LANGS.some(function (l) { return l.k === s; }) ? s : null;
  }
  function W(list) { return '~b(?:' + list.split(' ').join('|') + ')~b'; }
  var DQS = '¤(?:[^¤~~~n]|~~.)*¤?', CH = '¨(?:[^¨~~~n]|~~.)¨';
  var STR = DQS + '|¨(?:[^¨~~~n]|~~.)*¨?';
  var NUM = '~b(?:0[xX][0-9a-fA-F]+|[0-9]+(?:~.[0-9]+)?(?:[eE][+-]?[0-9]+)?)~b';
  var FN = '[A-Za-z_$][A-Za-z0-9_$]*(?=~()', TY = '~b[A-Z][A-Za-z0-9_]*~b';
  var CCOM = '//[^~n]*|/~*[~s~S]*?(?:~*/|$)';
  var JS = 'async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield null undefined true false NaN';
  var TS = JS + ' interface type enum implements namespace abstract readonly private public protected declare as keyof is any string number boolean never unknown';
  var PY = 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False self';
  var SH = 'if then else elif fi for while until do done case esac in function return exit export local echo cd source set unset alias read printf test';
  var SQL = 'select from where and or not insert into values update set delete create table drop alter add index join left right inner outer full cross on as group by order having limit offset distinct union all null is in like between exists case when then else end primary key foreign references default unique count sum avg min max asc desc with';
  var RUST = 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while';
  var GO = 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota';
  var C = 'auto break case char class const continue default do double else enum extern float for goto if inline int long namespace new delete private protected public register return short signed sizeof static struct switch template this typedef union unsigned using virtual void volatile while nullptr true false bool NULL';
  function jsRules(kw) { return [['cm', CCOM], ['st', STR + '|¦(?:~~[~s~S]|[^¦~~])*¦?'], ['nu', NUM], ['kw', W(kw)], ['fn', FN], ['ty', TY]]; }
  var R = {
    js: jsRules(JS), ts: jsRules(TS),
    py: [['cm', '#[^~n]*'], ['st', '¤¤¤[~s~S]*?(?:¤¤¤|$)|¨¨¨[~s~S]*?(?:¨¨¨|$)|' + STR], ['nu', NUM], ['kw', W(PY)], ['fn', FN], ['ty', TY]],
    html: [['cm', '<!--[~s~S]*?(?:-->|$)'], ['st', '¤[^¤]*¤?'], ['kw', '</?[A-Za-z][A-Za-z0-9:-]*|/?>'], ['at', '[A-Za-z:-]+(?==)']],
    css: [['cm', '/~*[~s~S]*?(?:~*/|$)'], ['st', STR], ['kw', '@[A-Za-z-]+'], ['va', '#[0-9a-fA-F]{3,8}~b'], ['at', '[A-Za-z-]+(?=[ ~t]*:)'], ['fn', '[A-Za-z-]+(?=~()'], ['nu', '-?[0-9]*~.?[0-9]+(?:px|em|rem|%|vh|vw|ms|s|deg|fr)?']],
    json: [['at', '¤(?:[^¤~~~n]|~~.)*¤(?=[ ~t]*:)'], ['st', DQS], ['nu', '-?[0-9]+(?:~.[0-9]+)?(?:[eE][+-]?[0-9]+)?'], ['kw', W('true false null')]],
    sh: [['cm', '(?:^|~s)#[^~n]*'], ['st', STR], ['va', '~$[A-Za-z_][A-Za-z0-9_]*|~$~{[^}]*~}|~$[0-9?#@!*]'], ['at', '~B-{1,2}[A-Za-z][A-Za-z0-9-]*'], ['nu', NUM], ['kw', W(SH)]],
    sql: [['cm', '--[^~n]*|/~*[~s~S]*?(?:~*/|$)'], ['st', '¨(?:[^¨]|¨¨)*¨?'], ['nu', NUM], ['kw', W(SQL)]],
    md: [['kw', '^#{1,6}[ ~t][^~n]*'], ['cm', '^>[^~n]*'], ['st', '¦[^¦~n]*¦'], ['fn', '~*~*[^*~n]+~*~*'], ['at', '~[[^~]~n]*~]~([^)~n]*~)'], ['nu', '^[ ~t]*(?:[-*+]|[0-9]+~.)[ ~t]']],
    rust: [['cm', CCOM], ['st', DQS + '|' + CH], ['nu', NUM], ['kw', W(RUST)], ['fn', FN + '|[a-z_][a-z0-9_]*!'], ['ty', TY]],
    go: [['cm', CCOM], ['st', DQS + '|' + CH + '|¦[^¦]*¦?'], ['nu', NUM], ['kw', W(GO)], ['fn', FN], ['ty', TY]],
    c: [['cm', CCOM], ['st', DQS + '|' + CH], ['kw', '^[ ~t]*#[ ~t]*[a-z]+'], ['nu', NUM], ['kw', W(C)], ['fn', FN], ['ty', TY]]
  };
  var cache = {};
  function build(k) {
    if (cache[k]) return cache[k];
    var rs = R[k], src = rs.map(function (r) { return '(' + E(r[1]) + ')'; }).join('|');
    return (cache[k] = { re: new RegExp(src, k === 'sql' ? 'gmi' : 'gm'), cls: rs.map(function (r) { return r[0]; }) });
  }
  /* Splits text into [class, piece] pairs; the pieces joined give back the exact text. */
  function tokenize(k, text) {
    text = String(text || '');
    if (!R[k] || text.length > 60000) return [[null, text]];
    var b = build(k), re = b.re, out = [], last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      if (m.index > last) out.push([null, text.slice(last, m.index)]);
      var c = null;
      for (var i = 1; i < m.length; i++) if (m[i] !== undefined) { c = b.cls[i - 1]; break; }
      out.push([c, m[0]]);
      last = re.lastIndex;
    }
    if (last < text.length) out.push([null, text.slice(last)]);
    return out;
  }
  A.hl = { LANGS: LANGS, normalize: normalize, tokenize: tokenize, E: E };
})();
