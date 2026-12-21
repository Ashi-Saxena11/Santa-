// Secret Santa API: sign-in through the Beats login API, the participant list, preferences and the draw.
// Used by server.js (local, `npm start`) and by api/index.js (Vercel). Data lives in MongoDB
// (MONGODB_URI) or, without it, in data.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cleanPrefs } from './public/js/gifts.js';
import { openStore } from './store.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// settings and secrets (MONGODB_URI) from .env next to this file, if there is one
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'data.json');
const LOGIN_URL = process.env.LOGIN_URL || 'https://majestic-api.interiorcompany.com/api/User/BeatsLogin';
const APP_TYPE = 'TDD';
const SESSION_TTL = 1000 * 60 * 60 * 12; // 12h
// Optional local test sign-in that skips the Beats API: set DEV_LOGIN="user:password" in .env.
// Off unless set, and only ever accepted from this machine.
const DEV_LOGIN = (() => {
  const v = process.env.DEV_LOGIN ?? 'off';
  const i = v.indexOf(':');
  return v === 'off' || i < 1 ? null : { user: v.slice(0, i).toLowerCase(), pass: v.slice(i + 1) };
})();
// The organiser's own sign-in, checked here and never sent to the Beats API: ADMIN_LOGIN="user:password".
// Works anywhere (local and Vercel). Keep the password in .env / Vercel settings, never in the code.
const ADMIN_LOGIN = (() => {
  const v = process.env.ADMIN_LOGIN || '';
  const i = v.indexOf(':');
  return i < 1 ? null : { user: v.slice(0, i).trim().toLowerCase(), pass: v.slice(i + 1) };
})();
// compare without leaking how much of the password matched
const sameSecret = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};
// Secret Santa admins (usernames or employee IDs). Override with ADMIN_USERS="syme001,other".
const ADMIN_USERS = (process.env.ADMIN_USERS || 'syme001').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

// ---------- store: opened once per running copy, reused across requests ----------
let storePromise;
export function getStore() {
  storePromise ??= openStore({ uri: process.env.MONGODB_URI, dbName: process.env.MONGODB_DB || 'secret_santa', file: DATA_FILE })
    .catch((e) => { storePromise = null; throw e; });
  return storePromise;
}

function publicParticipant(p) {
  return { id: p.id, name: p.name, email: p.email, joinedAt: p.joinedAt, revealed: Boolean(p.revealedAt), hasPrefs: Boolean(p.prefs) };
}

// ---------- helpers ----------
export function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  // on Vercel the body may already be parsed
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
    try { const t = String(req.body); return Promise.resolve(t ? JSON.parse(t) : {}); } catch { return Promise.reject(new Error('Bad JSON')); }
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Bad JSON')); } });
    req.on('error', reject);
  });
}
// Shuffle, then everyone gives to the next person: one closed loop, nobody draws themselves.
function draw(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  a.forEach((p, i) => { p.recipientId = a[(i + 1) % a.length].id; p.revealedAt = null; });
}
// what a Secret Santa sees about the person they give to: name, email and what they said they like
function recipientView(p) {
  return { name: p.name, email: p.email, prefs: p.prefs || null };
}
// a request straight from this machine (not through a proxy)
function isLocal(req) {
  const ip = req.socket?.remoteAddress || '';
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip) && !req.headers['x-forwarded-for'];
}

// ---------- api ----------
export async function handleApi(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    // Vercel sends every /api/* request to one function; the original path comes along as ?__p=
    const p = url.searchParams.get('__p');
    if (p != null) { url.pathname = '/api/' + p.replace(/^\/+/, ''); url.searchParams.delete('__p'); }
    await api(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { message: 'Something went wrong.' });
  }
}

async function api(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  const store = await getStore();
  await store.refresh();
  const db = store.db;

  async function startSession(user, { join = true } = {}) {
    const token = crypto.randomBytes(24).toString('hex');
    await store.createSession(token, { user, exp: Date.now() + SESSION_TTL });
    // Logging in before the draw signs you up (not the organiser's own admin sign-in).
    if (join && !db.drawnAt && !db.participants.some((x) => x.id === user.id)) {
      await store.addParticipant({ id: user.id, name: user.name, email: user.email, joinedAt: new Date().toISOString(), recipientId: null, revealedAt: null });
    }
    return send(res, 200, { token, user });
  }

  if (route === 'POST /api/login') {
    let body;
    try { body = await readBody(req); } catch { return send(res, 400, { message: 'Invalid request.' }); }
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    if (!username || !password) return send(res, 400, { message: 'Enter your username and password.' });

    // the organiser's admin sign-in (ADMIN_LOGIN): checked here, not by the Beats API, and not put in the hat
    if (ADMIN_LOGIN && username.toLowerCase() === ADMIN_LOGIN.user) {
      if (!sameSecret(password, ADMIN_LOGIN.pass)) return send(res, 401, { message: 'Username or password is incorrect.' });
      return startSession({ id: 'admin-' + ADMIN_LOGIN.user, name: 'Organiser', email: '', isAdmin: true }, { join: false });
    }

    // optional local test sign-in (DEV_LOGIN), only from this machine
    if (DEV_LOGIN && username.toLowerCase() === DEV_LOGIN.user && password === DEV_LOGIN.pass) {
      if (!isLocal(req)) return send(res, 401, { message: 'Username or password is incorrect.' });
      return startSession({ id: 'dev-' + DEV_LOGIN.user, name: 'Syme Dev', email: '', isAdmin: true });
    }

    let upstream;
    try {
      const r = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ UserName: username, Password: password, appType: APP_TYPE }),
      });
      upstream = await r.json();
    } catch {
      return send(res, 502, { message: 'The login service is not reachable. Try again in a moment.' });
    }
    if (upstream?.status !== 1 || !upstream.data) {
      return send(res, 401, { message: upstream?.message || 'Username or password is incorrect.' });
    }

    const d = upstream.data;
    const user = {
      id: String(d.employeeId),
      name: d.displayName || username,
      email: d.emailIdOfficial || '',
      isAdmin: ADMIN_USERS.length
        ? ADMIN_USERS.includes(username.toLowerCase()) || ADMIN_USERS.includes(String(d.employeeId))
        : Boolean(d.isAdmin),
    };
    return startSession(user);
  }

  // Public headcount for the sign-in page: a number and a flag, no names.
  if (url.pathname === '/api/stats' && req.method === 'GET') {
    return send(res, 200, { participants: db.participants.length, drawn: Boolean(db.drawnAt) });
  }

  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const session = token ? await store.getSession(token) : null;
  if (!session) return send(res, 401, { message: 'Your session has ended. Sign in again.' });
  const { user } = session;
  const me = db.participants.find((x) => x.id === user.id);

  if (route === 'POST /api/logout') { await store.deleteSession(token); return send(res, 200, { ok: true }); }

  if (route === 'GET /api/me') {
    const recipient = me?.revealedAt ? db.participants.find((x) => x.id === me.recipientId) : null;
    return send(res, 200, {
      user,
      joined: Boolean(me),
      drawn: Boolean(db.drawnAt),
      revealed: Boolean(me?.revealedAt),
      recipient: recipient ? recipientView(recipient) : null,
      prefs: me?.prefs || null,
      participantCount: db.participants.length,
    });
  }

  // your answers to the questions (and an optional wish); only until the draw freezes the list
  if (route === 'PUT /api/me/preferences') {
    if (!me) return send(res, 409, { message: 'The draw already happened without you, so there is no list to join.' });
    if (db.drawnAt) return send(res, 409, { message: 'The list is frozen: the draw has already happened.' });
    let body;
    try { body = await readBody(req); } catch { return send(res, 400, { message: 'Invalid request.' }); }
    const { prefs, error } = cleanPrefs(body);
    if (error) return send(res, 400, { message: error });
    await store.updateParticipant(me.id, { prefs: { ...prefs, updatedAt: new Date().toISOString() } });
    return send(res, 200, { prefs: me.prefs, participantCount: db.participants.length });
  }

  if (route === 'POST /api/reveal') {
    if (!db.drawnAt) return send(res, 409, { message: 'The draw has not happened yet.' });
    if (!me?.recipientId) return send(res, 404, { message: 'You are not part of this draw.' });
    const recipient = db.participants.find((x) => x.id === me.recipientId);
    if (!me.revealedAt) await store.updateParticipant(me.id, { revealedAt: new Date().toISOString() });
    return send(res, 200, { recipient: recipientView(recipient) });
  }

  // ---- admin ----
  if (url.pathname.startsWith('/api/admin/')) {
    if (!user.isAdmin) return send(res, 403, { message: 'Admins only.' });

    if (route === 'GET /api/admin/state') {
      return send(res, 200, {
        participants: db.participants.map(publicParticipant),
        count: db.participants.length,
        revealedCount: db.participants.filter((x) => x.revealedAt).length,
        drawnAt: db.drawnAt,
      });
    }
    if (route === 'POST /api/admin/draw') {
      if (db.drawnAt) return send(res, 409, { message: 'The draw already happened. Reset it first.' });
      if (db.participants.length < 3) return send(res, 409, { message: 'You need at least 3 participants to draw.' });
      draw(db.participants);
      const drawnAt = new Date().toISOString();
      await store.setDraw(drawnAt);
      return send(res, 200, { ok: true, drawnAt });
    }
    if (route === 'POST /api/admin/reset') {
      db.participants.forEach((x) => { x.recipientId = null; x.revealedAt = null; });
      await store.setDraw(null);
      return send(res, 200, { ok: true });
    }
    const m = url.pathname.match(/^\/api\/admin\/participants\/([^/]+)$/);
    if (m && req.method === 'DELETE') {
      if (db.drawnAt) return send(res, 409, { message: 'Reset the draw before removing people.' });
      const id = decodeURIComponent(m[1]);
      if (!db.participants.some((x) => x.id === id)) return send(res, 404, { message: 'Participant not found.' });
      await store.removeParticipant(id);
      return send(res, 200, { ok: true });
    }
  }

  return send(res, 404, { message: 'Not found.' });
}
