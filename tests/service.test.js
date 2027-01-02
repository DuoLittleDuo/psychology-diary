'use strict';
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const {mkdtemp, rm} = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const request = require('supertest');
const {createApp} = require('../server/app');
const {localPool,openDatabase} = require('../server/database');

let app, pool;
before(async () => {
  pool = localPool();
  app = await createApp(pool);
});
after(() => pool.end());
const profile = name => ({name,password:'integration-test-pass'});
const entry = user => ({id:'note_'+user.id, authorId:user.id, title:'测试记录', body:'放学后 </script> 一起走回家',
  ts:Date.now(),mood:'calm',visibility:'private',likes:[],comments:[]});
const route = name => encodeURI('/心理应用/'+name+'.html');

test('startup and routing expose only the intended app and health check', async () => {
  assert.throws(() => openDatabase({url:''}), /DATABASE_URL/);
  const service = request(app);
  await service.get('/healthz').expect(200,{ok:true});
  await service.get('/').expect(302).expect('Location',route('桌宠'));
  const shell = await service.get(route('写日记')).expect(200);
  assert.match(shell.text,/xq|cloud\.js/);
  assert.doesNotMatch(shell.text,/xqBootstrap|demoAccounts/);
  for(const p of ['/.env','/package.json','/server/api.js','/.git/config','/README.md',route('写日记-折叠版')]) {
    await service.get(p).expect(404);
  }
  await service.get(encodeURI('/心理应用/assets/cinema/snow.mp4')).set('Range','bytes=0-31').expect(206).expect('Content-Length','32');
});
test('login, rejection, logout, and session cookie', async () => {
  const client = request.agent(app);
  const user = profile('登录验证');
  await client.get('/api/state').expect(401);
  await client.post('/api/register').send({...user,password:'bad'}).expect(400);
  const response = await client.post('/api/register').send(user).expect(200);
  assert.match(response.headers['set-cookie'][0],/HttpOnly/);
  assert.match(response.headers['set-cookie'][0],/SameSite=Lax/);
  assert.doesNotMatch(response.text,/salt|password_hash|integration-test-pass/);
  await client.post('/api/register').send(user).expect(409);
  await client.post('/api/logout').send({}).expect(200);
  await client.get('/api/session').expect(401);
  await client.post('/api/login').send({...user,password:'incorrect'}).expect(401);
  await client.post('/api/login').send(user).expect(200);
  const {body} = await client.get('/api/session').expect(200);
  assert.equal(body.user.id,response.body.user.id);
});
test('same-origin and JSON requirements', async () => {
  await request(app).post('/api/register').set('Origin','https://test.invalid').send(profile('跨站')).expect(403);
  await request(app).post('/api/register').type('form').send(profile('表单')).expect(415);
});
test('diary, private draft, preferences and task storage are preserved across sessions', async () => {
  const client = request.agent(app);
  const user = profile('双设备测试');
  const {body:s} = await client.post('/api/register').send(user).expect(200);
  s.db.diaries.push(entry(s.user));
  const id = s.user.id;
  s.extras = {
    ['xq.draft.v1.'+id]:JSON.stringify({title:'我的草稿',body:'明天再写'}),
    ['xq.scrap.v1.'+id+'.2027-01-01.new']:JSON.stringify({body:'手账草稿'}),
    ['xq.focus.v1.'+id]:JSON.stringify({trees:[{mins:15,task:'阅读'}]}),
    ['xq.adventure.v1.'+id]:JSON.stringify({movieStamps:{snow:true}}),
    'xq.appearance.v1':'classic'
  };
  const {body:saved} = await client.put('/api/state').send(s).expect(200);
  assert.ok(saved.revision > s.revision);
  await client.put('/api/state').send(s).expect(409);
  const other = request.agent(app);
  const {body:fresh} = await other.post('/api/login').send(user).expect(200);
  assert.deepEqual(fresh.extras, s.extras);
  assert.deepEqual(fresh.db.diaries,s.db.diaries);
  const page = await other.get(route('写日记')).expect(200).expect('Cache-Control',/no-store/);
  assert.ok(page.text.includes('xqBootstrap'));
  assert.ok(!page.text.includes('放学后 </script>'));
  for (const [key,val] of [['xq.ai.v1','{}'],['xq.draft.v1.other','{}'],['earth-atlas-v1','{"token":"secret"}']]) {
    await client.put('/api/state').send({...fresh,extras:{[key]:val}}).expect(400);
  }
  const invalid = structuredClone(fresh);
  invalid.db.diaries[0].body='a'.repeat(2001);
  await client.put('/api/state').send(invalid).expect(400);
  assert.deepEqual((await other.get('/api/state')).body,fresh);
});
test('a restart keeps accounts and persisted data, and schema initialization is repeatable', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(),'xq-pg-'));
  const credentials = profile('数据库重启');
  let db;
  try {
    db = localPool(folder);
    const first = request.agent(await createApp(db));
    const {body:state} = await first.post('/api/register').send(credentials).expect(200);
    state.db.diaries.push(entry(state.user));
    await first.put('/api/state').send(state).expect(200);
    await db.end();
    db = localPool(folder);
    const second = request.agent(await createApp(db));
    const {body:restored} = await second.post('/api/login').send(credentials).expect(200);
    assert.deepEqual(restored.db.diaries,state.db.diaries);
  } finally {
    await db?.end();
    if(path.dirname(folder) === os.tmpdir() && path.basename(folder).startsWith('xq-pg-')) {
      await rm(folder,{recursive:true,force:true});
    }
  }
});
