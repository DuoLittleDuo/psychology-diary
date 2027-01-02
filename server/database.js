'use strict';
const path = require('node:path');
const { Pool } = require('pg');

// Production never falls back to the instance's temporary filesystem.
function openDatabase({local = false, url = process.env.DATABASE_URL} = {}) {
  if (url) {
    const pool = new Pool({
      connectionString: url, max: 6, connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000, statement_timeout: 15000,
    });
    pool.on('error', err => console.error('Postgres pool error', err.code));
    return pool;
  }
  if (local && process.env.NODE_ENV !== 'production') {
    return localPool(path.resolve(__dirname, '../.data/dev-postgres'));
  }
  throw new Error('请先配置 DATABASE_URL。本地开发可运行 npm run dev。');
}

// PGlite is a single connection. Serialize checkout (including transactions)
// so a concurrent request cannot join a different user's transaction.
function localPool(location = 'memory://') {
  const { PGlite } = require('@electric-sql/pglite');
  const db = new PGlite(location);
  let tail = Promise.resolve();
  async function connect() {
    const previous = tail;
    let release;
    tail = new Promise(resolve => { release = resolve; });
    await previous;
    return {
      query: async (sql, params) => {
        const r = await db.query(sql, params);
        return {...r, rowCount: r.affectedRows || r.rows.length};
      },
      release
    };
  }
  return {
    connect,
    async query(...args) {
      const client = await connect();
      try { return await client.query(...args); }
      finally { client.release(); }
    },
    async end() { await tail; await db.close(); }
  };
}
module.exports = {openDatabase, localPool};
