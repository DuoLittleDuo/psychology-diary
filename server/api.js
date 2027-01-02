'use strict';

const express = require('express');
const { randomBytes, createHash, scrypt, timingSafeEqual } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const { ApiError, check, obj, text } = require('./validation');
const { readState, saveState } = require('./state');

const lifetime = 14 * 24 * 60 * 60 * 1000;
const cookieName = 'xq_session';
const cookieOpts = {
  path: '/', httpOnly: true, sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production'
};
const digest = token => createHash('sha256').update(token).digest('hex');
const passwordHash = (password, salt) => derive(password, salt, 32,
  { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });

async function initSchema(pool) {
  const definitions = [
    `CREATE TABLE IF NOT EXISTS xq_accounts (
      id text PRIMARY KEY, name text NOT NULL UNIQUE, emoji text NOT NULL,
      salt text NOT NULL, password_hash text NOT NULL,
      revision integer NOT NULL DEFAULT 0, extras jsonb NOT NULL DEFAULT '{}',
      created_at timestamptz NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS xq_sessions (
      token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES xq_accounts(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS xq_session_expiry ON xq_sessions(expires_at)',
    `CREATE TABLE IF NOT EXISTS xq_contacts (
      id text PRIMARY KEY, sender text NOT NULL REFERENCES xq_accounts(id) ON DELETE CASCADE,
      recipient text NOT NULL REFERENCES xq_accounts(id) ON DELETE CASCADE,
      ts bigint NOT NULL, accepted boolean NOT NULL DEFAULT false, CHECK (sender <> recipient)
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS xq_contacts_pair
      ON xq_contacts(LEAST(sender,recipient), GREATEST(sender,recipient))`,
    `CREATE TABLE IF NOT EXISTS xq_diaries (
      id text PRIMARY KEY, author_id text NOT NULL REFERENCES xq_accounts(id) ON DELETE CASCADE,
      entry jsonb NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS xq_diary_author ON xq_diaries(author_id)',
    `CREATE TABLE IF NOT EXISTS xq_notices (
      id text PRIMARY KEY, recipient text NOT NULL REFERENCES xq_accounts(id) ON DELETE CASCADE,
      diary_id text NOT NULL REFERENCES xq_diaries(id) ON DELETE CASCADE,
      info jsonb NOT NULL, seen boolean NOT NULL DEFAULT false
    )`,
    'CREATE INDEX IF NOT EXISTS xq_notice_recipient ON xq_notices(recipient)',
    'CREATE INDEX IF NOT EXISTS xq_notice_diary ON xq_notices(diary_id)'
  ];
  for (const sql of definitions) await pool.query(sql);
}

async function transaction(pool, write, operation) {
  const conn = await pool.connect();
  try {
    await conn.query(write ? 'BEGIN' : 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    // A save can touch two accounts, their friendship, one diary and notices simultaneously.
    // Serialize these short snapshot updates, while ordinary readers keep their own MVCC view.
    if (write) await conn.query('LOCK TABLE xq_contacts IN SHARE ROW EXCLUSIVE MODE');
    const result = await operation(conn);
    await conn.query('COMMIT');
    return result;
  } catch (error) {
    await conn.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}

function tokenHash(req) {
  const match = /(?:^|;\s*)xq_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return match ? digest(match[1]) : null;
}

async function session(conn, req) {
  const hash = tokenHash(req);
  if (!hash) return null;
  const { rows } = await conn.query(`SELECT a.id, a.name, a.emoji, a.revision FROM xq_sessions s
    JOIN xq_accounts a ON a.id=s.user_id WHERE token_hash=$1 AND expires_at>now()`, [hash]);
  return rows[0] || null;
}

function requireLogin(value) {
  check(value, '登录已失效，请重新登录。', 401);
  return value;
}

async function getState(pool, req) {
  if (!tokenHash(req)) return null;
  return transaction(pool, false, async conn => {
    const account = await session(conn, req);
    return account ? readState(conn, account.id) : null;
  });
}

function createApi(pool) {
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  async function signIn(req, res, registering) {
    check(obj(req.body));
    const {name: input, password, emoji = '🌱'} = req.body;
    const name = typeof input === 'string' ? input.trim().normalize('NFC') : '';
    check(name && text(name, 12) && !/[\x00-\x1f\x7f]/.test(name), '昵称需为 1 至 12 个字符。');
    check(text(password, 128) && password.length >= 8 && password.trim(), '密码需为 8 至 128 个字符。');
    const token = randomBytes(32).toString('hex');
    let uid, salt, hash;
    if (registering) {
      check(text(emoji, 16) && /^\p{Extended_Pictographic}\uFE0F?$/u.test(emoji), '请重新选择头像。');
      uid = randomBytes(16).toString('hex');
      salt = randomBytes(16).toString('hex');
      hash = (await passwordHash(password, salt)).toString('hex');
    } else {
      const { rows } = await pool.query('SELECT id, salt, password_hash FROM xq_accounts WHERE name=$1', [name]);
      const user = rows[0];
      const actual = await passwordHash(password, user?.salt || randomBytes(16).toString('hex'));
      check(user && timingSafeEqual(actual, Buffer.from(user.password_hash, 'hex')), '昵称或密码错误。', 401);
      uid = user.id;
    }
    const data = await transaction(pool, true, async conn => {
      if (registering) {
        const result = await conn.query(`INSERT INTO xq_accounts(id,name,emoji,salt,password_hash)
          VALUES($1,$2,$3,$4,$5) ON CONFLICT (name) DO NOTHING RETURNING id`, [uid, name, emoji, salt, hash]);
        check(result.rows.length, '昵称已被使用。', 409);
      }
      await conn.query('DELETE FROM xq_sessions WHERE token_hash=$1 OR expires_at<=now()', [tokenHash(req)]);
      await conn.query(`INSERT INTO xq_sessions(token_hash,user_id,expires_at)
        VALUES($1,$2,now() + interval '14 days')`, [digest(token), uid]);
      return readState(conn, uid);
    });
    res.cookie(cookieName, token, { ...cookieOpts, maxAge: lifetime }).json(data);
  }

  router.post('/register', (req, res) => signIn(req, res, true));
  router.post('/login', (req, res) => signIn(req, res, false));
  router.post('/logout', async (req, res) => {
    await pool.query('DELETE FROM xq_sessions WHERE token_hash=$1', [tokenHash(req)]);
    res.clearCookie(cookieName, cookieOpts).json({ok: true});
  });
  router.get('/session', async (req, res) => {
    const {revision, ...user} = requireLogin(await session(pool, req));
    res.json({user, revision});
  });
  router.get('/state', async (req, res) => {
    res.json(requireLogin(await getState(pool, req)));
  });
  router.put('/state', async (req, res) => {
    check(tokenHash(req), '请登录后再同步。', 401);
    const result = await transaction(pool, true, async conn => {
      const account = requireLogin(await session(conn, req));
      return saveState(conn, account, req.body);
    });
    res.json(result);
  });
  router.use((err, _req, res, next) => {
    if (err instanceof ApiError) res.status(err.status).json({error: err.message});
    else next(err);
  });
  return router;
}

module.exports = Object.assign(createApi, {initSchema, getState});
