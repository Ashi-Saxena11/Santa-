// Where the participants, the draw and sign-in sessions are kept.
// With MONGODB_URI set: MongoDB. One document per participant in `participants` (its _id is the
// participant's id), the draw's state in `meta` (_id "draw"), sign-ins in `sessions` (expire on their own).
// Without it: data.json plus sessions in memory, for local use.
//
// The server may run as many short-lived copies at once (Vercel), so every request starts with
// refresh() to read the current state, and each change writes only the documents it touches.
import fs from 'node:fs';
import { MongoClient } from 'mongodb';

const EMPTY = () => ({ participants: [], drawnAt: null });

function fileStore(file) {
  let db;
  try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { db = EMPTY(); }
  const write = async () => fs.writeFileSync(file, JSON.stringify(db, null, 2));
  const sessions = new Map();
  return {
    kind: `file ${file}`,
    db,
    async refresh() {},
    async addParticipant(p) { if (!db.participants.some((x) => x.id === p.id)) { db.participants.push(p); await write(); } },
    async updateParticipant(id, patch) { Object.assign(db.participants.find((p) => p.id === id) || {}, patch); await write(); },
    async removeParticipant(id) { db.participants = db.participants.filter((p) => p.id !== id); await write(); },
    async setDraw(drawnAt) { db.drawnAt = drawnAt; await write(); }, // participants were already updated in place
    async createSession(token, s) { sessions.set(token, s); },
    async getSession(token) {
      const s = sessions.get(token);
      if (s && s.exp < Date.now()) { sessions.delete(token); return null; }
      return s || null;
    },
    async deleteSession(token) { sessions.delete(token); },
  };
}

async function mongoStore(uri, dbName, importFile) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const mdb = client.db(dbName);
  const people = mdb.collection('participants');
  const meta = mdb.collection('meta');
  const sessions = mdb.collection('sessions');
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});

  const toDoc = ({ id, ...rest }) => ({ _id: id, ...rest });
  const fromDoc = ({ _id, ...rest }) => ({ id: _id, ...rest });
  const db = EMPTY();

  const store = {
    kind: `MongoDB database "${dbName}"`,
    db,
    imported: 0,
    async refresh() {
      const [list, draw] = await Promise.all([people.find().sort({ joinedAt: 1 }).toArray(), meta.findOne({ _id: 'draw' })]);
      db.participants = list.map(fromDoc);
      db.drawnAt = draw?.drawnAt ?? null;
      return draw;
    },
    async addParticipant(p) {
      await people.updateOne({ _id: p.id }, { $setOnInsert: toDoc(p) }, { upsert: true });
      if (!db.participants.some((x) => x.id === p.id)) db.participants.push(p);
    },
    async updateParticipant(id, patch) {
      await people.updateOne({ _id: id }, { $set: patch });
      Object.assign(db.participants.find((p) => p.id === id) || {}, patch);
    },
    async removeParticipant(id) {
      await people.deleteOne({ _id: id });
      db.participants = db.participants.filter((p) => p.id !== id);
    },
    // writes everyone's recipientId/revealedAt (already set on db.participants) and the draw time
    async setDraw(drawnAt) {
      if (db.participants.length) {
        await people.bulkWrite(db.participants.map((p) => ({
          updateOne: { filter: { _id: p.id }, update: { $set: { recipientId: p.recipientId ?? null, revealedAt: p.revealedAt ?? null } } },
        })), { ordered: false });
      }
      await meta.updateOne({ _id: 'draw' }, { $set: { drawnAt, updatedAt: new Date().toISOString() } }, { upsert: true });
      db.drawnAt = drawnAt;
    },
    async createSession(token, s) { await sessions.insertOne({ _id: token, user: s.user, exp: s.exp, expiresAt: new Date(s.exp) }); },
    async getSession(token) {
      const s = await sessions.findOne({ _id: token });
      if (!s || s.exp < Date.now()) return null;
      return { user: s.user, exp: s.exp };
    },
    async deleteSession(token) { await sessions.deleteOne({ _id: token }); },
  };

  // the first time, bring over whatever data.json already had
  const draw = await store.refresh();
  if (!db.participants.length && !draw && importFile && fs.existsSync(importFile)) {
    try {
      const old = JSON.parse(fs.readFileSync(importFile, 'utf8'));
      for (const p of old.participants || []) await store.addParticipant(p);
      await store.setDraw(old.drawnAt ?? null);
      store.imported = db.participants.length;
    } catch {}
  }
  return store;
}

export async function openStore({ uri, dbName, file }) {
  return uri ? mongoStore(uri, dbName, file) : fileStore(file);
}
