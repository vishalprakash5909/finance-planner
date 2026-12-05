// Finance planner server: static files + a small JSON state API. No dependencies.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8301);
const PIN = process.env.PLANNER_PIN || '';
const DIST = path.join(__dirname, 'dist');
const DATA_DIR = process.env.DATA_DIR || '/data/db';
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const LOG_DIR = process.env.LOG_DIR || '/var/log/app';
const ACCESS_DIR = process.env.ACCESS_DIR || '/var/log/access';
const MAX_BODY = 2 * 1024 * 1024;

for (const d of [DATA_DIR, BACKUP_DIR, LOG_DIR, ACCESS_DIR]) { try { fs.mkdirSync(d, { recursive: true }); } catch {} }

function log(file, line) { try { fs.appendFileSync(file, line + '\n'); } catch {} }
const appLog = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); log(path.join(LOG_DIR, 'app.log'), l); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
const SEC = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
};

// Static cache (files are small): raw + gzip, loaded at startup.
const files = new Map();
function loadDist(dir = DIST, base = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { loadDist(p, base + '/' + e.name); continue; }
    const buf = fs.readFileSync(p);
    const ext = path.extname(e.name);
    files.set(base + '/' + e.name, { buf, gz: /^\.(html|js|css|svg|webmanifest|json)$/.test(ext) ? zlib.gzipSync(buf, { level: 9 }) : null,
      type: TYPES[ext] || 'application/octet-stream', etag: '"' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + '"' });
  }
}
loadDist();

// ---- state API ----
function isLocalRequest(req) {
  // Requests via the Cloudflare tunnel carry cf-* / forwarded headers or a public Host.
  if (req.headers['cf-connecting-ip'] || req.headers['cf-ray'] || req.headers['x-forwarded-for']) return false;
  const host = (req.headers.host || '').split(':')[0];
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
}
const failures = new Map();
function authOk(req) {
  if (!PIN) return isLocalRequest(req);            // no PIN: only direct local access may use server storage
  const ip = req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '?';
  const f = failures.get(ip) || { n: 0, t: 0 };
  if (f.n >= 10 && Date.now() - f.t < 15 * 60 * 1000) return null;   // locked out
  const given = Buffer.from(String(req.headers['x-planner-key'] || ''));
  const want = Buffer.from(PIN);
  const ok = given.length === want.length && crypto.timingSafeEqual(given, want);
  if (!ok) { failures.set(ip, { n: f.n + 1, t: Date.now() }); } else failures.delete(ip);
  return ok;
}
function readState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return { updatedAt: 0, data: {} }; } }
function writeState(data) {
  const day = new Date().toISOString().slice(0, 10);
  const bak = path.join(BACKUP_DIR, `state-${day}.json`);
  if (fs.existsSync(STATE_FILE) && !fs.existsSync(bak)) {
    try { fs.copyFileSync(STATE_FILE, bak); } catch {}
    const old = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('state-')).sort().slice(0, -14);
    for (const f of old) { try { fs.unlinkSync(path.join(BACKUP_DIR, f)); } catch {} }
  }
  const state = { updatedAt: Date.now(), data };
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, STATE_FILE);
  return state;
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SEC });
  res.end(JSON.stringify(obj));
}

function handleApi(req, res) {
  const auth = authOk(req);
  if (auth === null) return json(res, 429, { error: 'too many attempts' });
  if (!auth) {
    // Without a PIN over the tunnel: tell the client server storage is off (it keeps using the browser).
    return PIN ? json(res, 401, { error: 'pin required' }) : json(res, 200, { enabled: false });
  }
  if (req.method === 'GET') return json(res, 200, { enabled: true, ...readState() });
  if (req.method === 'PUT') {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString());
        const data = body && body.data;
        if (!data || typeof data !== 'object' || Array.isArray(data)) return json(res, 400, { error: 'bad body' });
        const clean = {};
        for (const [k, v] of Object.entries(data)) if (/^ff_[A-Za-z0-9_]{1,60}$/.test(k) && typeof v === 'string') clean[k] = v;
        const st = writeState(clean);
        json(res, 200, { enabled: true, updatedAt: st.updatedAt });
      } catch { json(res, 400, { error: 'bad json' }); }
    });
    return;
  }
  json(res, 405, { error: 'method not allowed' });
}

const server = http.createServer((req, res) => {
  const t0 = Date.now();
  res.on('finish', () => log(path.join(ACCESS_DIR, 'access.log'),
    `${new Date().toISOString()} ${req.headers['cf-connecting-ip'] || req.socket.remoteAddress} "${req.method} ${req.url.split('?')[0]}" ${res.statusCode} ${Date.now() - t0}ms`));
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  if (p === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (p === '/api/state') return handleApi(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  const f = files.get(p === '/' ? '/index.html' : p);
  if (!f) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SEC }); return res.end('Not found'); }
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304); return res.end(); }
  const headers = { 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', ...SEC };
  const useGz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (useGz) headers['Content-Encoding'] = 'gzip';
  const body = useGz ? f.gz : f.buf;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
});
server.listen(PORT, '0.0.0.0', () => appLog(`finance-planner listening on :${PORT} (pin ${PIN ? 'set' : 'not set'}, ${files.size} files)`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
