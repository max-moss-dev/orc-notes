const http = require('http');
const fs = require('fs');
const path = require('path');

const APP = process.env.ORC_APP_DIR || __dirname;
const DATA = process.env.ORC_APP_DATA || path.join(__dirname, 'data');
const PORT = Number(process.env.ORC_APP_PORT || process.env.PORT || 0);
const IMG = path.join(DATA, 'images');
const TRASH = path.join(DATA, 'images-trash');
const BAK = path.join(DATA, 'backups');
const STATE = path.join(DATA, 'notes.json');
const MAX_IMG = 15 * 1024 * 1024;
const MAX_STATE = 20 * 1024 * 1024;
const BAK_EVERY = 10 * 60 * 1000;
const BAK_KEEP = 100;
[IMG, TRASH, BAK].forEach((d) => fs.mkdirSync(d, { recursive: true }));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp'
};
const STATIC_OK = /^(index\.html|(css|js|vendor)\/.+)$/;

/* Rolling copies of notes.json in ORC_APP_DATA/backups, so one bad write never loses everything. */
function backup(force) {
  try {
    if (!fs.existsSync(STATE)) return;
    const files = fs.readdirSync(BAK).filter((f) => /^notes-.*\.json$/.test(f)).sort();
    const last = files[files.length - 1];
    if (!force && last && Date.now() - fs.statSync(path.join(BAK, last)).mtimeMs < BAK_EVERY) return;
    const name = 'notes-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    fs.copyFileSync(STATE, path.join(BAK, name));
    files.push(name);
    files.slice(0, Math.max(0, files.length - BAK_KEEP)).forEach((f) => { try { fs.unlinkSync(path.join(BAK, f)); } catch (e) { /* ignore */ } });
  } catch (e) { console.error('backup failed', e); }
}
backup(true);

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {}));
  res.end(body);
}
function json(res, code, obj) { send(res, code, JSON.stringify(obj)); }
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function sniff(b) {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return '.png';
  if (b[0] === 0xff && b[1] === 0xd8) return '.jpg';
  if (b.toString('latin1', 0, 4) === 'GIF8') return '.gif';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return null;
}
function saveImage(buf) {
  const ext = sniff(buf);
  if (!ext) throw new Error('This is not a PNG, JPEG, GIF or WebP image');
  const id = require('crypto').randomBytes(8).toString('hex') + ext;
  fs.writeFileSync(path.join(IMG, id), buf);
  return id;
}
async function fetchImage(url) {
  let u;
  try { u = new URL(url); } catch (e) { throw new Error('Invalid URL'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http and https URLs work');
  const r = await fetch(u, { signal: AbortSignal.timeout(15000), redirect: 'follow' });
  if (!r.ok) throw new Error('The server answered ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_IMG) throw new Error('The image is larger than 15 MB');
  return buf;
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://127.0.0.1');
  const p = decodeURIComponent(url.pathname);
  const m = req.method;

  if (p === '/api/state' && m === 'GET') {
    if (!fs.existsSync(STATE)) return json(res, 200, { exists: false, pages: [], activeId: null });
    const d = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    return json(res, 200, { exists: true, pages: d.pages || [], activeId: d.activeId || null });
  }
  if (p === '/api/state' && m === 'PUT') {
    const d = JSON.parse((await readBody(req, MAX_STATE)).toString('utf8'));
    if (!d || !Array.isArray(d.pages)) return json(res, 400, { error: 'pages must be an array' });
    let force = false;
    try { force = (JSON.parse(fs.readFileSync(STATE, 'utf8')).pages || []).length > d.pages.length; } catch (e) { /* no previous state */ }
    backup(force);
    const tmp = STATE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ pages: d.pages, activeId: d.activeId }));
    fs.renameSync(tmp, STATE);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/images' && m === 'POST') {
    return json(res, 200, { id: saveImage(await readBody(req, MAX_IMG)) });
  }
  if (p === '/api/images/fetch' && m === 'POST') {
    const d = JSON.parse((await readBody(req, MAX_IMG * 2)).toString('utf8') || '{}');
    let buf;
    if (d.base64) {
      buf = Buffer.from(String(d.base64).replace(/^data:[^,]*,/, ''), 'base64');
      if (buf.length > MAX_IMG) throw new Error('The image is larger than 15 MB');
    } else if (d.url) buf = await fetchImage(d.url);
    else return json(res, 400, { error: 'Give a url or base64 data' });
    return json(res, 200, { id: saveImage(buf) });
  }
  let mm = p.match(/^\/img\/([a-f0-9]{16}\.(png|jpg|gif|webp))$/);
  if (mm && m === 'GET') {
    const f = path.join(IMG, mm[1]);
    const t = path.join(TRASH, mm[1]);
    /* Undo can bring back a deleted image block: its file moves back out of images-trash. */
    if (!fs.existsSync(f) && fs.existsSync(t)) {
      try { fs.renameSync(t, f); } catch (e) { console.error('image restore failed', e); }
    }
    const src = fs.existsSync(f) ? f : (fs.existsSync(t) ? t : null);
    if (!src) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, fs.readFileSync(src), TYPES['.' + mm[2]], { 'Cache-Control': 'private, max-age=31536000', 'X-Content-Type-Options': 'nosniff' });
  }
  mm = p.match(/^\/api\/images\/([a-f0-9]{16}\.(png|jpg|gif|webp))$/);
  if (mm && m === 'DELETE') {
    /* Moved to images-trash, not erased, so undo or a restored backup can still find its images. */
    try { fs.renameSync(path.join(IMG, mm[1]), path.join(TRASH, mm[1])); } catch (e) { /* already gone */ }
    return json(res, 200, { ok: true });
  }
  if (m === 'GET') {
    const rel = p === '/' ? 'index.html' : p.replace(/^\//, '');
    const f = path.resolve(APP, rel);
    if (STATIC_OK.test(rel) && f.startsWith(path.resolve(APP) + path.sep) && fs.existsSync(f)) {
      return send(res, 200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream');
    }
  }
  send(res, 404, JSON.stringify({ error: 'Not found' }));
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: e.message }); else res.end();
  });
}).listen(PORT, '127.0.0.1', () => console.error('Notes backend on ' + PORT));
