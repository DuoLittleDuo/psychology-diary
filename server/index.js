'use strict';
const {openDatabase} = require('./database');
const {createApp} = require('./app');
async function start() {
  const local = process.argv.includes('--local');
  const port = Number(process.env.PORT || 10000);
  const host = local ? '127.0.0.1' : '0.0.0.0';
  const pool = openDatabase({local});
  try {
    const app = await createApp(pool);
    const server = app.listen(port, host, () => console.log('小球心事簿已启动', host, port));
    const stop = () => server.close(() => pool.end().catch(() => {process.exitCode = 1;}));
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
  } catch (err) {
    await pool.end();
    throw err;
  }
}
start().catch(err => {
  console.error('启动失败', err.code || err.message.replace(/postgres(?:ql)?:\/\/\S+/gi,'[数据库地址已隐藏]'));
  process.exitCode = 1;
});
