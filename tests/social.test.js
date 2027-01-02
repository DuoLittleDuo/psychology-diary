'use strict';

const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const {randomUUID} = require('node:crypto');
const {createApp} = require('../server/app');
const {localPool} = require('../server/database');

let pool, app;
before(async () => {
  pool = localPool();
  app = await createApp(pool);
});
after(() => pool.end());

async function register() {
  const client = request.agent(app);
  const profile = {name: randomUUID().slice(0, 10), password: 'sample-pass-01'};
  const {body} = await client.post('/api/register').send(profile).expect(200);
  return {
    id: body.user.id,
    state: async () => (await client.get('/api/state').expect(200)).body,
    async save(edit, status = 200) {
      const {revision, db, extras} = await this.state();
      edit(db);
      return (await client.put('/api/state').send({revision, db, extras}).expect(status)).body;
    }
  };
}
const profile = (db, account) => db.users.find(u => u.id === account.id);
const byId = (db, item) => db.diaries.find(d => d.id === item.id);
const diary = (who, visibility) => ({
  id: randomUUID(), authorId: who.id, ts: Date.now(), title: '示例',
  body: '散步十分钟', visibility, mood: 'happy', likes: [], comments: []
});
const reply = (who, fields = {}) => ({
  id: randomUUID(), uid: who.id, text: '今天也去了公园', ts: Date.now(), ...fields
});
const add = (a, b) => a.save(db => {
  db.requests.push({id: randomUUID(), from: a.id, to: b.id, ts: Date.now()});
});
const accept = (a, b) => a.save(db => {
  db.requests = db.requests.filter(r => r.from !== b.id);
  profile(db, a).friends.push(b.id);
  profile(db, b).friends.push(a.id);
});

test('可见范围随双向好友关系变化，第三方不获取申请、好友列表或心情分析', async () => {
  const author = await register(), peer = await register(), stranger = await register();
  const own = diary(author, 'private'), shared = diary(author, 'friends'), open = diary(author, 'public');
  open.aiMood = 'calm';
  open.aiMoodSrc = 'local';
  await author.save(db => db.diaries.push(own, shared, open));
  const posts = async viewer => (await viewer.state()).db.diaries.filter(d => d.authorId === author.id);
  assert.equal((await posts(author)).length, 3);
  assert.equal((await posts(peer)).length, 1);
  assert.equal((await posts(peer))[0].aiMood, undefined);
  await peer.save(db => profile(db, peer).friends.push(author.id), 403);
  await add(peer, author);
  assert.equal((await stranger.state()).db.requests.length, 0);
  await accept(author, peer);
  const peerDb = (await peer.state()).db;
  assert(byId(peerDb, shared));
  assert(!byId(peerDb, own));
  assert.deepEqual(profile(peerDb, author).friends, [peer.id]);
  assert.deepEqual(profile((await stranger.state()).db, author).friends, []);
  await peer.save(db => {profile(db, peer).friends = [];});
  assert(!byId((await peer.state()).db, shared));
  assert.deepEqual(profile((await author.state()).db, author).friends, []);
});

test('非作者不能改写他人内容、伪造点赞与评论，也不能覆盖不可见日记', async () => {
  const a = await register(), b = await register();
  const own = diary(a, 'private'), open = diary(a, 'public');
  await a.save(db => db.diaries.push(own, open));
  await b.save(db => {byId(db, open).body = '替作者修改';}, 403);
  await b.save(db => byId(db, open).likes.push(a.id), 403);
  await b.save(db => byId(db, open).comments.push(reply(a)), 403);
  await b.save(db => db.diaries.push({...own, authorId: b.id}), 409);
  await b.save(db => db.notices.push({id: randomUUID(), to: a.id, type: 'like'}));
  const {db} = await a.state();
  assert.deepEqual(byId(db, own), own);
  assert.deepEqual(byId(db, open), open);
  assert.deepEqual(db.notices, []);
});

test('点赞、评论和二级回复通知由服务端生成，撤赞与删除会同步清理', async () => {
  const author = await register(), visitor = await register(), other = await register();
  const open = diary(author, 'public');
  await author.save(db => db.diaries.push(open));
  const top = reply(visitor);
  await visitor.save(db => {
    const d = byId(db, open);
    d.likes.push(visitor.id);
    d.comments.push(top);
  });
  const inbox = async user => (await user.state()).db.notices;
  assert.deepEqual((await inbox(author)).map(n => n.type).sort(), ['comment', 'like']);
  await author.save(db => db.notices.forEach(n => {n.read = true;}));
  assert((await inbox(author)).every(n => n.read));
  await visitor.save(db => {byId(db, open).likes = [];});
  assert.equal((await inbox(author)).length, 1);
  const child = reply(other, {replyTo: visitor.id, replyToCid: top.id});
  await other.save(db => byId(db, open).comments.push(child));
  assert.equal((await inbox(visitor))[0].type, 'reply');
  assert.equal((await inbox(author)).length, 2);
  await other.save(db => {byId(db, open).comments = [];}, 403);
  await visitor.save(db => {byId(db, open).comments = [];});
  assert.equal((await inbox(visitor)).length + (await inbox(author)).length, 0);
  await visitor.save(db => byId(db, open).comments.push(reply(visitor)));
  await author.save(db => {db.diaries = db.diaries.filter(d => d.id !== open.id);});
  assert.deepEqual(await inbox(author), []);
  assert(!byId((await visitor.state()).db, open));
});

test('精简上传省略未改动的他人日记，任一字段非法时整个写入事务回滚', async () => {
  const author = await register(), reader = await register();
  const open = diary(author, 'public'), own = diary(reader, 'private');
  await author.save(db => db.diaries.push(open));
  await reader.save(db => {db.diaries = [own];});
  assert.deepEqual(byId((await author.state()).db, open), open);
  const before = await reader.state();
  await reader.save(db => {
    db.requests.push({id: randomUUID(), from: reader.id, to: author.id, ts: Date.now()});
    db.diaries = [{...diary(reader, 'private'), images: ['https://example.invalid/external.jpg']}];
  }, 400);
  const after = await reader.state();
  assert.equal(after.revision, before.revision);
  assert.deepEqual(byId(after.db, own), own);
  assert.equal((await author.state()).db.requests.length, 0);
});
