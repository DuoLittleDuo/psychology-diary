// Both the full window and its local-file child pages use the same theme and quick finder.
(() => {
  'use strict';
  const root = document.documentElement;
  const appearanceKey = 'xq.appearance.v1';
  const params = new URLSearchParams(location.search);
  const currentPage = decodeURIComponent(location.pathname.split('/').pop());
  const landing = currentPage === '桌宠.html';
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  function applyTheme(name) {
    root.dataset.theme = name === 'classic' ? 'classic' : 'pixel';
    const pixel = root.dataset.theme === 'pixel';
    for (const el of document.querySelectorAll('[data-theme-choice]')) {
      el.setAttribute('aria-pressed', String(el.dataset.themeChoice === root.dataset.theme));
    }
    const toggle = document.querySelector('#themeToggle');
    if (toggle) {
      toggle.querySelector('span').textContent = pixel ? '像素风' : '插画风';
      toggle.title = pixel ? '切换到插画风' : '切换到像素风';
      toggle.setAttribute('aria-label', toggle.title);
    }
    window.dispatchEvent(new Event('xq-theme'));
  }
  root.dataset.page = currentPage.split('.')[0];
  applyTheme(params.get('theme') || read(appearanceKey));
  window.addEventListener('storage', e => { if (e.key === appearanceKey) applyTheme(e.newValue); });
  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(root.dataset.theme);
    const destinations = [
      ['写日记', '写日记.html', '记录 心情 草稿 新建'],
      ['我的日记', '写日记.html#mine', '回顾 手账 翻页 列表 我的记录'],
      ['拼贴手账', '拼贴手账.html', '手帐 封面 模板 内页 照片 换风格'],
      ['日记探险', '探险模式.html', '旅游 游玩 解谜 冒险 景区'],
      ['动漫样片 · 第九小节', '写日记.html#demo', '漫剧 预览 视频 试听'],
      ['心情扭蛋', '写日记.html#gacha', '情绪球 扭蛋机 漫剧 月度总结'],
      ['专注森林', '专注模式.html', '番茄钟 计时 学习 休息'],
      ['日记广场', '写日记.html#public', '广场 公开 分享 社区'],
      ['心情日历', '写日记.html#calendar', '日期 统计 月份 月历'],
      ['好友动态', '写日记.html#friends', '朋友 好友'],
      ['切换账号', '写日记.html#account', '登录 注册']
    ];
    if (!landing) destinations.unshift(['返回桌宠', '桌宠.html', '首页 主页 小球 星球']);
    const places = [
      ['长白山雪乡','snow'], ['西湖苏堤','lake'], ['长安夜市','city'], ['鼓浪屿','island'],
      ['敦煌鸣沙山','desert'], ['西双版纳雨林','forest'], ['元阳梯田','terrace'], ['漠河北极村','aurora']
    ].map(([label, id]) => [label, '探险模式.html#' + id, '景区 旅行 探险']);
    const dialog = document.createElement('dialog');
    dialog.id = 'xqFinder';
    dialog.setAttribute('aria-label','查找日记和功能');
    dialog.innerHTML = '<div class="xq-search-row"><input type="search" autocomplete="off" autofocus placeholder="找日记、功能或目的地…" aria-label="查找日记、功能或目的地" aria-controls="xqResults">' +
      '<button type="button" aria-label="关闭查找">×</button></div>' +
      '<div id="xqResults"></div><div class="xq-keys">↑ ↓ 选择　 Enter 打开　 Esc 返回</div>';
    document.body.append(dialog);
    const input = dialog.querySelector('input'), box = dialog.querySelector('#xqResults');
    let selected = 0, rows = [], mine = [];
    const norm = t => String(t || '').toLowerCase().replace(/\s/g,'');
    const moods = {happy:'开心',hopeful:'期待',angry:'生气',anxious:'焦虑',calm:'平静',down:'低落',tired:'疲惫'};
    function getEntries() {
      // Never include a different account's entries, even if public.
      try {
        const db = JSON.parse(read('xq.diary.v6'));
        if (!db?.session || !db.users.some(u => u.id === db.session)) return [];
        return db.diaries.filter(d => d.authorId === db.session).sort((a,b) => b.ts-a.ts).map(d => {
          const date = new Date(d.ts), stamp = (date.getMonth()+1)+'月'+date.getDate()+'日';
          return [d.title || d.body.slice(0,28) || '照片日记', '写日记.html?story='+encodeURIComponent(d.id)+'#mine',
            d.body + ' ' + stamp + ' ' + (moods[d.mood] || ''), stamp];
        });
      } catch { return []; }
    }
    function highlight() {
      for (const [i, a] of rows.entries()) a.classList.toggle('xq-active', i === selected);
      rows[selected]?.scrollIntoView({block:'nearest'});
    }
    function draw() {
      box.replaceChildren(); rows = []; selected = 0;
      const q = norm(input.value);
      for (const [group, items] of [['功能',destinations], ['我的日记',mine], ['目的地',places]]) {
        const results = q ? items.filter(([title, , keys]) => norm(title + ' ' + keys).includes(q)) :
          items === mine ? items.slice(0,4) : items;
        if (!results.length) continue;
        const h = document.createElement('h3'); h.textContent = group; box.append(h);
        const groupBox=document.createElement('div');
        if(!q && items!==mine)groupBox.className='xq-grid';
        box.append(groupBox);
        for (const [label, href, , stamp] of results) {
          const a = document.createElement('a'), name = document.createElement('span'), hint = document.createElement('span');
          name.textContent = label; hint.textContent = stamp || '›';
          a.href = href; a.append(name,hint);
          a.addEventListener('click', () => dialog.close());
          rows.push(a); groupBox.append(a);
        }
      }
      if (!rows.length) { const msg = document.createElement('p'); msg.textContent = '没找到，试试日期、心情或正文中的词。'; box.append(msg); }
      box.scrollTop = 0; highlight();
    }
    function open() {
      if (dialog.open || document.querySelector('dialog[open],.modal-mask:not(.hidden),#imgModal:not(.hidden)')) return;
      document.querySelectorAll(':popover-open').forEach(pop => pop.hidePopover());
      mine = getEntries(); input.value = ''; dialog.showModal(); draw(); input.focus();
    }
    window.addEventListener('storage', e => {
      if (e.key === 'xq.diary.v6' && dialog.open) { mine = getEntries(); draw(); }
    });
    dialog.addEventListener('close', () => { mine = []; rows = []; box.replaceChildren(); });
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    input.oninput = draw;
    document.addEventListener('click', e => {
      if (e.target.closest('[data-find]')) open();
      const theme = e.target.closest('#themeToggle,[data-theme-choice]');
      if (!theme) return;
      applyTheme(theme.dataset.themeChoice || (root.dataset.theme === 'pixel' ? 'classic' : 'pixel'));
      try { localStorage.setItem(appearanceKey,root.dataset.theme); } catch {}
    });
    window.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (dialog.open) {
        if (e.key === 'Escape') { dialog.close(); e.preventDefault(); }
        if ((e.key === 'ArrowDown'||e.key === 'ArrowUp') && rows.length) {
          selected = (selected + rows.length + (e.key === 'ArrowDown' ? 1 : -1)) % rows.length;
          highlight(); e.preventDefault(); input.focus();
        }
        if (e.key === 'Enter' && e.target === input) { e.preventDefault(); rows[selected]?.click(); }
        e.stopImmediatePropagation(); return;
      }
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) ||
          (e.key === '/' && !e.target.closest('input,textarea,select,[contenteditable]'))) {
        e.preventDefault(); open();
      }
    }, true);
  });
})();
