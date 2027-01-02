/* Injected by the web service only. Local file mode never loads this script. */
(() => {
  'use strict';
  const DB = 'xq.diary.v6';
  const INSPIRE = 'xq.inspiration.v1';
  const BUFFER = 'xq.cloud.pending.v1';
  const HOME = '/心理应用/桌宠.html';
  const authChannel = window === top && 'BroadcastChannel' in window
    ? new BroadcastChannel('xq.cloud.auth.v1') : null;
  const bootstrap = document.getElementById('xqBootstrap');

  async function request(path, method = 'GET', body) {
    const response = await fetch('/api/' + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body, signal: AbortSignal.timeout(30000),
      keepalive: !!body && body.length < 16000 && document.hidden
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || (!result && response.status !== 204)) {
      throw Object.assign(new Error(result?.error || '服务暂时不可用，请稍后重试。'), { status: response.status });
    }
    return result;
  }

  function loginScreen() {
    if (window !== top) { top.location.reload(); return; }
    document.body.className = 'xq-auth';
    document.body.innerHTML = `
      <main class="xq-card" aria-labelledby="xqTitle">
        <img width="68" height="68" alt="" src="/心理应用/assets/earth.webp">
        <h1 id="xqTitle">小球心事簿</h1>
        <p>登录后，在不同设备上继续写日记。</p>
        <form id="xqAuthForm">
          <label>昵称<input name="name" autocomplete="username" placeholder="1 至 12 个字符" maxlength="12" required></label>
          <label>密码<input name="password" type="password" autocomplete="current-password" placeholder="至少 8 个字符" minlength="8" maxlength="128" required></label>
          <span id="xqAuthError" role="alert"></span>
          <button class="xq-primary" type="submit">登录</button>
          <button id="xqSwitch" type="button">还没有账号？注册</button>
        </form>
        <small>日记与草稿会保存在服务器。请使用独立密码，体验时请勿填写真实敏感信息。</small>
      </main>`;
    const form = document.querySelector('#xqAuthForm');
    const submit = form.querySelector('[type=submit]');
    const toggle = form.querySelector('#xqSwitch');
    const error = form.querySelector('#xqAuthError');
    const password = form.elements.password;
    let registering = false;
    toggle.onclick = () => {
      registering = !registering;
      submit.textContent = registering ? '注册并登录' : '登录';
      toggle.textContent = registering ? '已有账号？登录' : '还没有账号？注册';
      password.autocomplete = registering ? 'new-password' : 'current-password';
      password.value = error.textContent = '';
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const name = form.elements.name.value.trim();
      if (!name || !password.value.trim()) { error.textContent = '请填写昵称和密码。'; return; }
      toggle.disabled = submit.disabled = true;
      error.textContent = '正在连接…';
      try {
        await request(registering ? 'register' : 'login', 'POST', JSON.stringify({ name, password: password.value }));
        password.value = '';
        authChannel?.postMessage('changed');
        location.reload();
      } catch (e) {
        error.textContent = e.status ? e.message : '网络连接失败，请稍后重试。';
        toggle.disabled = submit.disabled = false;
      }
    };
  }

  // The top-level document owns the only write queue for the whole tab, including
  // any diary/focus pages opened in the planet's iframe.
  function createStore(initial) {
    const user = initial.user;
    const id = user.id;
    const windows = new Map();
    const keys = new Set(['xq.appearance.v1', 'xqpet.planet', 'xq.diary.cover', 'xq.diary.style',
      'earth-atlas-v1', 'xq.focus.v1.' + id, 'xq.adventure.v1.' + id, 'xq.draft.v1.' + id]);
    const isExtra = key => keys.has(key) || key.startsWith('xq.scrap.v1.' + id + '.');
    let revision = initial.revision;
    const values = new Map();
    // Only the user's own diaries and edits to other people's interactions
    // belong in a PUT. Avoid repeatedly serializing the public photo feed.
    const social = d => JSON.stringify([d.likes, d.comments]);
    let baseline = new Map(), compactDb;
    function compact(db) {
      return { ...db, diaries: db.diaries.filter(d => d.authorId === id || social(d) !== baseline.get(d.id)) };
    }
    function setBaseline(db) {
      baseline = new Map(db.diaries.filter(d => d.authorId !== id).map(d => [d.id, social(d)]));
      compactDb = compact(db);
    }
    let dirty = false, serial = 0, timer, sending, halted = false;
    let problem = null;

    function valid(data) {
      return data?.db?.session === id && data.db.users?.some(u => u.id === id)
        && Array.isArray(data.db.diaries) && Number.isSafeInteger(data.revision);
    }
    function load(data) {
      if (!valid(data)) throw new Error('会话数据不完整');
      revision = data.revision;
      for (const key of values.keys()) if (isExtra(key)) values.delete(key);
      for (const [key, value] of Object.entries(data.extras)) if (isExtra(key)) values.set(key, value);
      values.set(DB, JSON.stringify(data.db));
      setBaseline(data.db);
    }
    function snapshot() {
      const extras = Object.fromEntries([...values].filter(([key]) => isExtra(key)));
      return { revision, db: compactDb, extras };
    }
    // A page may navigate after a PUT is committed but before its reply is
    // received. Allow only an equivalent, already-confirmed edit through.
    function confirmed(data, pending) {
      if (!valid(data) || data.revision !== pending.revision + 1) return false;
      const sent = new Set(pending.db.diaries.map(d => d.id));
      const byId = (a, b) => a.id.localeCompare(b.id);
      const stable = (_key, obj) => obj && typeof obj === 'object' && !Array.isArray(obj)
        ? Object.fromEntries(Object.keys(obj).sort().map(k => [k, obj[k]])) : obj;
      const project = ({ db, extras }) => JSON.stringify({
        extras,
        friends: [...db.users.find(u => u.id === id).friends].sort(),
        requests: db.requests.slice().sort(byId),
        read: db.notices.filter(n => n.read).map(n => n.id).sort(),
        diaries: db.diaries.filter(d => d.authorId === id || sent.has(d.id)).sort(byId)
      }, stable);
      return project(data) === project(pending);
    }

    // Only unsent changes live in sessionStorage. Never upload or back up AI keys.
    load(initial);
    const pending = JSON.parse(sessionStorage.getItem(BUFFER));
    if (valid(pending) && !confirmed(initial, pending)) {
      revision = pending.revision;
      const proposed = new Map(pending.db.diaries.map(d => [d.id, d]));
      const diaries = pending.db.diaries.filter(d => d.authorId === id);
      for (const d of initial.db.diaries) {
        if (d.authorId !== id) diaries.push(proposed.get(d.id) || d);
      }
      for (const key of values.keys()) if (isExtra(key)) values.delete(key);
      for (const [key, value] of Object.entries(pending.extras)) if (isExtra(key)) values.set(key, value);
      const db = { ...pending.db, diaries };
      values.set(DB, JSON.stringify(db));
      compactDb = compact(db);
      dirty = true;
      if (revision !== initial.revision) problem = conflict();
    } else sessionStorage.removeItem(BUFFER);
    const inspiration = JSON.parse(sessionStorage.getItem(INSPIRE));
    if (inspiration?.uid === id) values.set(INSPIRE, JSON.stringify(inspiration));
    else sessionStorage.removeItem(INSPIRE);

    function conflict() {
      return { status: 409, message: '云端记录已经更新。为免覆盖其他设备的内容，本次上传已停止。请先下载本机副本，再读取云端版本。' };
    }
    function paint() {
      const label = problem ? '未同步' : dirty ? '同步中…' : '已同步';
      for (const [target, client] of windows) {
        if (target.closed || target.XQCloud !== client) windows.delete(target);
        else client.render(label, problem, dirty);
      }
    }
    function reset() {
      halted = true;
      clearTimeout(timer);
      document.documentElement.style.visibility = 'hidden';
      location.replace(HOME);
    }
    async function send() {
      try {
        while (dirty && !halted) {
          const posted = serial;
          const proposed = snapshot();
          let data;
          try {
            data = await request('state', 'PUT', JSON.stringify(proposed));
          } catch (e) {
            if (e.status !== 409) throw e;
            data = await request('state');
            if (!confirmed(data, proposed)) throw e;
          }
          if (halted) return;
          if (!valid(data)) { reset(); return; }
          revision = data.revision;
          // Do not adopt unrelated public-feed changes until the next page load.
          // Advance the baseline only for interactions we actually submitted.
          for (const d of proposed.db.diaries) {
            if (d.authorId !== id) baseline.set(d.id, social(d));
          }
          compactDb = serial === posted ? compact(compactDb) : compact(JSON.parse(values.get(DB)));
          if (serial === posted) {
            sessionStorage.removeItem(BUFFER);
            dirty = false;
          } else {
            sessionStorage.setItem(BUFFER, JSON.stringify(snapshot()));
          }
          paint();
        }
      } catch (err) {
        if (err.status === 401) { reset(); return; }
        problem = err.status === 409 ? conflict() : {
          status: err.status, message: err.status ? err.message : '连接中断，本次更改尚未保存到云端。请检查网络后重试。'
        };
        paint();
        throw err;
      }
    }
    function flush() {
      clearTimeout(timer);
      if (sending) return sending;
      if (problem?.status === 409) return Promise.reject(new Error(problem.message));
      if (halted || !dirty) return Promise.resolve();
      problem = null;
      paint();
      sending = send().finally(() => { sending = null; });
      return sending;
    }
    function later() {
      clearTimeout(timer);
      timer = setTimeout(() => flush().catch(() => {}), 450);
    }
    function write(origin, key, value) {
      if (halted) throw new Error('请重新登录。');
      const db = key === DB ? JSON.parse(value) : null;
      if (key === DB && db?.session !== id) throw new Error('不能切换云端账号。');
      const oldValue = values.get(key) ?? null;
      if (value === oldValue) return;
      const change = v => v === null ? values.delete(key) : values.set(key, v);
      change(value);
      const previousDb = compactDb;
      try {
        if (db) compactDb = compact(db);
        if (key === DB || isExtra(key)) {
          sessionStorage.setItem(BUFFER, JSON.stringify(snapshot()));
          dirty = true;
          serial++;
          if (!problem) later();
          paint();
        } else if (key === INSPIRE) {
          if (value === null) sessionStorage.removeItem(key);
          else sessionStorage.setItem(key, value);
        }
      } catch (e) {
        compactDb = previousDb;
        change(oldValue);
        throw e;
      }
      for (const [target, client] of windows) {
        if (target !== origin && !target.closed && target.XQCloud === client)
          target.dispatchEvent(new target.StorageEvent('storage', { key, oldValue, newValue: value }));
      }
    }
    function connect(win, data) {
      if (!valid(data)) { reset(); throw new Error('云端账号已切换。'); }
      if (!dirty && data.revision >= revision) load(data);
      win.addEventListener('DOMContentLoaded', () => {
        windows.set(win, win.XQCloud);
        paint();
      }, { once: true });
      win.addEventListener('pagehide', () => windows.delete(win), { once: true });
      return Object.freeze({
        getItem: key => values.get(String(key)) ?? null,
        setItem: (key, value) => write(win, String(key), String(value)),
        removeItem: key => write(win, String(key), null),
        key: i => [...values.keys()][i] ?? null,
        get length() { return values.size; }
      });
    }
    async function refresh(discard = false) {
      if (discard) sessionStorage.removeItem(BUFFER);
      else await flush();
      if (halted) return;
      halted = true;
      clearTimeout(timer);
      location.reload();
    }
    async function logout() {
      await flush();
      if (halted) return;
      await request('logout', 'POST', '{}');
      sessionStorage.removeItem(INSPIRE);
      sessionStorage.removeItem(BUFFER);
      authChannel?.postMessage('changed');
      reset();
    }

    if (dirty && !problem) later();
    authChannel?.addEventListener('message', reset);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (dirty && !problem) flush().catch(() => {});
      } else {
        request('session').then(data => {
          if (data.user?.id !== id) reset();
        }).catch(err => { if (err.status === 401) reset(); });
      }
    });
    addEventListener('pagehide', () => { document.documentElement.style.visibility = 'hidden'; });
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    return { connect, user, flush, refresh, logout, paint, snapshot };
  }

  function installUI(store) {
    const badge = document.createElement('button');
    badge.id = 'xqSync';
    badge.type = 'button';
    badge.title = '查看云端账号与同步状态';
    const panel = document.createElement('dialog');
    panel.id = 'xqAccount';
    panel.setAttribute('aria-labelledby', 'xqAccountName');
    panel.innerHTML = `
      <h2 id="xqAccountName"></h2><p id="xqAccountSummary" role="status"></p>
      <div><button id="xqRetry" type="button" class="xq-primary">重试同步</button>
      <button id="xqBackup" type="button">下载本机副本</button>
      <button id="xqRefresh" type="button">读取云端版本</button>
      <button id="xqLogout" type="button">退出登录</button>
      <button id="xqClose" type="button">关闭</button></div>`;
    const find = selector => panel.querySelector(selector);
    const summary = find('#xqAccountSummary');
    find('#xqAccountName').textContent = store.user.name + ' 的云端账号';
    let problem = null;
    function account() {
      if (!panel.isConnected) {
        if (!document.body) {
          document.addEventListener('DOMContentLoaded', account, { once: true });
          return;
        }
        document.body.append(panel);
      }
      if (!panel.open) panel.showModal();
    }
    function render(label, error, changed) {
      problem = error;
      const draft = document.getElementById('draftState');
      if (draft && !changed && /^草稿已存本机|^草稿已保存到本机/.test(draft.textContent)) {
        draft.textContent = '草稿已同步';
      }
      badge.textContent = label;
      badge.dataset.state = error ? 'failed' : changed ? 'pending' : 'synced';
      badge.hidden = self !== top && !changed;
      summary.textContent = error?.message || (changed ? '正在保存，请等到显示“已同步”后再离开。' :
        '已同步。其他设备上修改的内容、好友申请和新消息可通过“读取云端版本”获取。');
      find('#xqRetry').hidden = !error || error.status === 409;
      find('#xqBackup').textContent = error ? '下载本机副本' : '下载个人日记和进度';
      find('#xqLogout').hidden = !!error;
      find('#xqClose').hidden = !!error;
      // The owning page's modal covers the whole tab, including any iframe.
      if (error && window === top) account();
    }
    badge.onclick = account;
    panel.oncancel = e => { if (problem) e.preventDefault(); };
    find('#xqClose').onclick = () => panel.close();
    find('#xqRetry').onclick = () => store.flush().then(() => panel.close()).catch(() => {});
    find('#xqRefresh').onclick = () => {
      if (problem && !confirm('读取云端版本会丢弃本机所有未同步更改，确认继续吗？')) return;
      store.refresh(!!problem).catch(() => {});
    };
    find('#xqLogout').onclick = () => store.logout().catch(() => {
      if (!problem) summary.textContent = '退出失败，请检查网络后重试。';
    });
    find('#xqBackup').onclick = () => {
      const data = store.snapshot();
      const own = data.db.diaries.filter(d => d.authorId === store.user.id);
      const blob = new Blob([JSON.stringify({ diaries: own, extras: data.extras }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.download = problem ? '小球心事簿-未同步副本.json' : '小球心事簿-个人备份.json';
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    };
    document.addEventListener('click', event => {
      if (!event.target.closest('[data-open="account"], #btnSwitch, a[href$="#account"]')) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      account();
    }, true);
    const ready = () => {
      document.body.append(badge);
      if (!panel.isConnected) document.body.append(panel);
      const swap = document.getElementById('btnSwitch');
      if (swap) swap.textContent = '云端账号';
      const privacy = document.querySelector('[data-privacy-note]');
      if (privacy) privacy.textContent = '云端会按分享范围保存日记。公开内容对所有登录用户可见，请勿填写真实敏感信息。';
      store.paint();
    };
    document.addEventListener('DOMContentLoaded', ready, { once: true });
    return { render, account };
  }

  if (!bootstrap) {
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', loginScreen, { once: true });
    else loginScreen();
    return;
  }
  try {
    const data = JSON.parse(bootstrap.textContent);
    bootstrap.remove();
    const store = window === top ? createStore(data) : top.XQCloud.store;
    const storage = store.connect(window, data);
    // The classic scripts all use synchronous localStorage reads. Isolate them
    // from demo storage without patching Storage.prototype or touching file mode.
    Object.defineProperty(window, 'localStorage', { value: storage });
    window.XQCloud = { store, storage, flush: store.flush, refresh: () => store.refresh(),
      logout: store.logout, ...installUI(store) };
  } catch {
    window.stop();
    document.documentElement.replaceChildren();
    const message = document.createElement('p');
    message.textContent = '无法打开云端日记，请允许站点使用浏览器存储后刷新重试。';
    document.documentElement.append(message);
  }
})();
