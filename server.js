const http = require('http');
const fs = require('fs');
const path = require('path');
const APP = process.env.ORC_APP_DIR || __dirname;
const DATA = process.env.ORC_APP_DATA || path.join(__dirname,'data');
const PORT = Number(process.env.ORC_APP_PORT || process.env.PORT || 0);
const TOKEN = process.env.ORC_APP_TOKEN || '';
const IMG = path.join(DATA,'images');
const TRASH = path.join(DATA,'images-trash');
const BAK = path.join(DATA,'backups');
const STATE = path.join(DATA,'notes.json');
const MAX_IMG = 15 * 1024 * 1024;
const MAX_STATE = 20 * 1024 * 1024;
const BAK_EVERY = 10 * 60 * 1000;
const BAK_KEEP = 100;
[IMG,TRASH,BAK].forEach(d => fs.mkdirSync(d,{recursive:true}));
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.webp':'image/webp'};
const STATIC_OK = /^(index\.html|island\.html|(css|js|vendor)\/.+)$/;

function backup(force) {
  try {
    if (!fs.existsSync(STATE)) return;
    const files = fs.readdirSync(BAK).filter(f => /^notes-.*\.json$/.test(f)).sort();
    const last = files[files.length-1];
    if (!force && last && Date.now()-fs.statSync(path.join(BAK,last)).mtimeMs < BAK_EVERY) return;
    const name = 'notes-' + new Date().toISOString().replace(/[:.]/g,'-') + '.json';
    fs.copyFileSync(STATE,path.join(BAK,name)); files.push(name);
    files.slice(0,Math.max(0,files.length-BAK_KEEP)).forEach(f => { try { fs.unlinkSync(path.join(BAK,f)); } catch (e) {} });
  } catch (e) { console.error('backup failed',e); }
}
backup(true);
function send(res,code,body,type,extra) {
  res.writeHead(code,Object.assign({'Content-Type':type || 'application/json; charset=utf-8','Cache-Control':'no-store'},extra || {})); res.end(body);
}
function json(res,code,obj) { send(res,code,JSON.stringify(obj)); }
function readBody(req,limit) {
  return new Promise((resolve,reject) => {
    const chunks = []; let size = 0;
    req.on('data',chunk => { size += chunk.length; if (size > limit) { reject(new Error('too large')); req.destroy(); return; } chunks.push(chunk); });
    req.on('end',() => resolve(Buffer.concat(chunks))); req.on('error',reject);
  });
}
function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return '.jpg';
  if (buf.toString('latin1',0,4) === 'GIF8') return '.gif';
  if (buf.toString('latin1',0,4) === 'RIFF' && buf.toString('latin1',8,12) === 'WEBP') return '.webp';
  return null;
}
function saveImage(buf) {
  const ext = sniff(buf); if (!ext) throw new Error('This is not a PNG, JPEG, GIF or WebP image');
  const id = require('crypto').randomBytes(8).toString('hex') + ext;
  fs.writeFileSync(path.join(IMG,id),buf); return id;
}
function imageFile(id) {
  const file = path.join(IMG,id), trash = path.join(TRASH,id);
  if (!fs.existsSync(file) && fs.existsSync(trash)) {
    try { fs.renameSync(trash,file); } catch (e) { console.error('image restore failed',e); }
  }
  return fs.existsSync(file) ? file : fs.existsSync(trash) ? trash : null;
}
async function fetchImage(value) {
  let url; try { url = new URL(value); } catch (e) { throw new Error('Invalid URL'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only http and https URLs work');
  const response = await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'follow'});
  if (!response.ok) throw new Error('The server answered ' + response.status);
  const buf = Buffer.from(await response.arrayBuffer());
  if (buf.length > MAX_IMG) throw new Error('The image is larger than 15 MB'); return buf;
}
async function handle(req,res) {
  const url = new URL(req.url,'http://127.0.0.1'), p = decodeURIComponent(url.pathname), method = req.method;
  if (method !== 'GET' && method !== 'HEAD' && (!TOKEN || req.headers['x-orc-token'] !== TOKEN)) return json(res,403,{error:'The Notes backend request is not authorized.'});
  if (p === '/api/state' && method === 'GET') {
    if (!fs.existsSync(STATE)) return json(res,200,{exists:false,pages:[],activeId:null});
    const data = JSON.parse(fs.readFileSync(STATE,'utf8'));
    return json(res,200,{exists:true,pages:data.pages || [],activeId:data.activeId || null});
  }
  if (p === '/api/state' && method === 'PUT') {
    const data = JSON.parse((await readBody(req,MAX_STATE)).toString('utf8'));
    if (!data || !Array.isArray(data.pages)) return json(res,400,{error:'pages must be an array'});
    let force = false;
    try { force = (JSON.parse(fs.readFileSync(STATE,'utf8')).pages || []).length > data.pages.length; } catch (e) {}
    backup(force);
    const tmp = STATE + '.tmp';
    fs.writeFileSync(tmp,JSON.stringify({pages:data.pages,activeId:data.activeId})); fs.renameSync(tmp,STATE);
    return json(res,200,{ok:true});
  }
  if (p === '/api/images' && method === 'POST') return json(res,200,{id:saveImage(await readBody(req,MAX_IMG))});
  if (p === '/api/images/fetch' && method === 'POST') {
    const data = JSON.parse((await readBody(req,MAX_IMG * 2)).toString('utf8') || '{}'); let buf;
    if (data.base64) {
      buf = Buffer.from(String(data.base64).replace(/^data:[^,]*,/,''),'base64');
      if (buf.length > MAX_IMG) throw new Error('The image is larger than 15 MB');
    } else if (data.url) buf = await fetchImage(data.url);
    else return json(res,400,{error:'Give a url or base64 data'});
    return json(res,200,{id:saveImage(buf)});
  }
  let match = p.match(/^\/api\/images\/([a-f0-9]{16}\.(png|jpg|gif|webp))\/data$/);
  if (match && method === 'GET') {
    const file = imageFile(match[1]);
    if (!file) return json(res,404,{error:'The image file is missing.'});
    return json(res,200,{mime:TYPES['.' + match[2]],base64:fs.readFileSync(file).toString('base64')});
  }
  match = p.match(/^\/img\/([a-f0-9]{16}\.(png|jpg|gif|webp))$/);
  if (match && method === 'GET') {
    const file = imageFile(match[1]);
    if (!file) return send(res,404,'Not found','text/plain');
    return send(res,200,fs.readFileSync(file),TYPES['.' + match[2]],{'Cache-Control':'private, max-age=31536000','X-Content-Type-Options':'nosniff'});
  }
  match = p.match(/^\/api\/images\/([a-f0-9]{16}\.(png|jpg|gif|webp))$/);
  if (match && method === 'DELETE') {
    try { fs.renameSync(path.join(IMG,match[1]),path.join(TRASH,match[1])); } catch (e) {}
    return json(res,200,{ok:true});
  }
  if (method === 'GET') {
    const rel = p === '/' ? 'index.html' : p.replace(/^\//,''), file = path.resolve(APP,rel);
    if (STATIC_OK.test(rel) && file.startsWith(path.resolve(APP) + path.sep) && fs.existsSync(file)) return send(res,200,fs.readFileSync(file),TYPES[path.extname(file)] || 'application/octet-stream');
  }
  return json(res,404,{error:'Not found'});
}
http.createServer((req,res) => {
  handle(req,res).catch(error => { console.error(error); if (!res.headersSent) json(res,500,{error:error.message}); else res.end(); });
}).listen(PORT,'127.0.0.1',() => console.error('Notes backend on ' + PORT));
