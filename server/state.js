'use strict';

const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual: equal } = require('node:util');
const { check, obj, id, time, unique, content, comment, validateExtras } = require('./validation');

const denied = '无权修改他人的日记、互动或好友关系。';
const conflict = '云端记录已更新，请保留未同步的内容并刷新后重试。';

// Build a projection for exactly one account. Passwords, other users' extras, their
// complete friendship lists, and unreadable entries are never sent to the browser.
async function readState(conn, uid) {
  const { rows: [account] } = await conn.query('SELECT id,name,emoji,revision,extras FROM xq_accounts WHERE id=$1', [uid]);
  const { rows: contacts } = await conn.query('SELECT * FROM xq_contacts WHERE sender=$1 OR recipient=$1 ORDER BY ts,id', [uid]);
  const friends = [], requests = [];
  for (const c of contacts) {
    if (c.accepted) friends.push(c.sender === uid ? c.recipient : c.sender);
    else requests.push({id: c.id, from: c.sender, to: c.recipient, ts: Number(c.ts)});
  }
  const { rows: profiles } = await conn.query('SELECT id,name,emoji FROM xq_accounts ORDER BY created_at,id');
  const users = profiles.map(p => ({
    ...p, color: '#e3f0ff', bio: '', demo: false,
    friends: p.id === uid ? friends : (friends.includes(p.id) ? [uid] : [])
  }));
  const { rows } = await conn.query(`SELECT entry FROM xq_diaries
    WHERE author_id=$1 OR entry->>'visibility'='public'
      OR (entry->>'visibility'='friends' AND author_id=ANY($2::text[]))
    ORDER BY id`, [uid, friends]);
  const diaries = rows.map(({entry}) => {
    if (entry.authorId !== uid) {
      delete entry.aiMood;
      delete entry.aiMoodSrc;
    }
    return entry;
  });
  const visible = new Set(diaries.map(d => d.id));
  const { rows: messages } = await conn.query(
    'SELECT id,diary_id,info,seen FROM xq_notices WHERE recipient=$1 ORDER BY id', [uid]);
  const notices = messages.filter(n => visible.has(n.diary_id)).map(n => ({
    ...n.info, id: n.id, to: uid, did: n.diary_id, read: n.seen
  }));
  const {revision, extras, ...user} = account;
  return {user, revision, db: {v: 6, session: uid, users, diaries, requests, notices}, extras};
}

async function saveContacts(conn, uid, prev, next, changed) {
  const people = unique(prev.users);
  const self = unique(next.users).get(uid);
  check(self && Array.isArray(self.friends));
  const before = new Set(people.get(uid).friends);
  const after = new Set(self.friends);
  const requests = unique(next.requests);
  const pending = unique(prev.requests);

  // Only the recipient of an existing pending request can create a friendship.
  for (const other of after) {
    if (before.has(other)) continue;
    const incoming = prev.requests.find(r => r.from === other && r.to === uid);
    check(incoming && !requests.has(incoming.id), denied, 403);
    await conn.query('UPDATE xq_contacts SET accepted=true WHERE id=$1 AND recipient=$2', [incoming.id, uid]);
    changed.add(other);
  }
  for (const other of before) {
    if (after.has(other)) continue;
    await conn.query(`DELETE FROM xq_contacts WHERE accepted AND
      ((sender=$1 AND recipient=$2) OR (sender=$2 AND recipient=$1))`, [uid, other]);
    changed.add(other);
  }
  for (const r of prev.requests) {
    if (requests.has(r.id) || (r.to === uid && after.has(r.from))) continue;
    await conn.query('DELETE FROM xq_contacts WHERE id=$1 AND NOT accepted', [r.id]);
    changed.add(r.to === uid ? r.from : r.to);
  }
  for (const r of next.requests) {
    if (pending.has(r.id)) {
      check(equal(r, pending.get(r.id)), denied, 403);
      continue;
    }
    check(r.from === uid && r.to !== uid && people.has(r.to) && !after.has(r.to), denied, 403);
    check(time(r.ts));
    const inserted = await conn.query(`INSERT INTO xq_contacts(id,sender,recipient,ts)
      VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [r.id, uid, r.to, r.ts]);
    check(inserted.rows.length, conflict, 409);
    changed.add(r.to);
  }
}

// The browser proposes a new view, never a replacement of another person's content.
// Only the signed-in user's own likes and new comments may be added.
function interactions(uid, old, proposed) {
  const author = proposed.authorId;
  const likes = new Set(old?.likes || []);
  const incoming = proposed.likes || [];
  check(Array.isArray(incoming) && incoming.every(id));
  check(equal(new Set(incoming.filter(u => u !== uid)), new Set([...likes].filter(u => u !== uid))), denied, 403);
  if (incoming.includes(uid)) likes.add(uid);
  else likes.delete(uid);

  const previous = unique(old?.comments || []);
  const next = unique(proposed.comments || []);
  const comments = [];
  for (const c of previous.values()) {
    if (next.has(c.id)) {
      check(equal(c, next.get(c.id)), denied, 403);
      if (c.replyToCid) check(next.has(c.replyToCid), '删除主评论时需同时删除其回复。');
      comments.push(c);
    } else {
      const parent = previous.get(c.replyToCid);
      const ownThread = parent && parent.uid === uid && !next.has(parent.id);
      check(author === uid || c.uid === uid || ownThread, denied, 403);
    }
  }
  for (const c of next.values()) {
    if (!previous.has(c.id)) comments.push(comment(c, uid, next));
  }
  return {likes: [...likes], comments};
}

async function updateNotices(conn, uid, old, entry, changed) {
  const author = entry.authorId;
  async function notify(to, type, c) {
    if (to === uid) return;
    const info = {from: uid, type, ts: Date.now()};
    if (c) { info.cid = c.id; info.text = c.text; }
    await conn.query(`INSERT INTO xq_notices(id,recipient,diary_id,info) VALUES($1,$2,$3,$4)`,
      [randomUUID(), to, entry.id, JSON.stringify(info)]);
    changed.add(to);
  }
  const liked = !!old?.likes.includes(uid);
  if (!liked && entry.likes.includes(uid)) await notify(author, 'like');
  if (liked && !entry.likes.includes(uid)) {
    await conn.query(`DELETE FROM xq_notices WHERE diary_id=$1 AND info->>'from'=$2 AND info->>'type'='like'`,
      [entry.id, uid]);
  }
  const prev = unique(old?.comments || []);
  const next = unique(entry.comments);
  for (const cid of prev.keys()) {
    if (next.has(cid)) continue;
    const removed = await conn.query(
      `DELETE FROM xq_notices WHERE diary_id=$1 AND info->>'cid'=$2 RETURNING recipient`, [entry.id, cid]);
    for (const n of removed.rows) changed.add(n.recipient);
  }
  for (const c of next.values()) {
    if (prev.has(c.id)) continue;
    await notify(author, c.replyTo === author ? 'reply' : 'comment', c);
    if (c.replyTo && c.replyTo !== author) await notify(c.replyTo, 'reply', c);
  }
}

async function saveDiaries(conn, uid, prev, next, changed) {
  const visible = unique(prev.diaries);
  const proposed = unique(next.diaries);
  for (const old of visible.values()) {
    if (old.authorId === uid && !proposed.has(old.id)) {
      await conn.query('DELETE FROM xq_diaries WHERE id=$1 AND author_id=$2', [old.id, uid]);
    }
  }
  for (const d of proposed.values()) {
    const old = visible.get(d.id);
    if (equal(d, old)) continue;
    check(old ? old.authorId === d.authorId : d.authorId === uid, denied, 403);
    const body = content(d);
    if (d.authorId !== uid) check(equal(content(old), body), denied, 403);
    const social = interactions(uid, old, d);
    if (!old) {
      // DO NOTHING prevents an ID collision with a hidden entry from turning into an overwrite.
      const inserted = await conn.query(`INSERT INTO xq_diaries(id,author_id,entry)
        VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id`,
        [d.id, uid, JSON.stringify({...body, ...social})]);
      check(inserted.rows.length, conflict, 409);
    } else if (d.authorId === uid) {
      await conn.query('UPDATE xq_diaries SET entry=$1 WHERE id=$2 AND author_id=$3',
        [JSON.stringify({...body, ...social}), d.id, uid]);
    } else {
      await conn.query('UPDATE xq_diaries SET entry=entry || $1::jsonb WHERE id=$2',
        [JSON.stringify(social), d.id]);
      changed.add(d.authorId);
    }
    await updateNotices(conn, uid, old, {...body, ...social}, changed);
  }
}

async function saveState(conn, account, input) {
  const uid = account.id;
  check(obj(input) && obj(input.db) && input.db.v === 6 && Number.isInteger(input.revision));
  check(input.db.session === uid, '登录账号已切换，请刷新页面。', 403);
  check(input.revision === account.revision, conflict, 409);
  const extras = validateExtras(input.extras, uid);
  const prev = (await readState(conn, uid)).db;
  const changed = new Set([uid]);
  await saveContacts(conn, uid, prev, input.db, changed);
  await saveDiaries(conn, uid, prev, input.db, changed);

  // Clients can acknowledge notices but cannot create notifications or change their text.
  const acknowledged = [...unique(input.db.notices).values()].filter(n => n.read === true).map(n => n.id);
  if (acknowledged.length) {
    await conn.query('UPDATE xq_notices SET seen=true WHERE recipient=$1 AND id=ANY($2::text[])',
      [uid, acknowledged]);
  }
  await conn.query('UPDATE xq_accounts SET extras=$1 WHERE id=$2', [JSON.stringify(extras), uid]);
  await conn.query('UPDATE xq_accounts SET revision=revision+1 WHERE id=ANY($1::text[])', [[...changed]]);
  return readState(conn, uid);
}

module.exports = {readState, saveState};
