// 基于手绘手账版 c7573ba 的双页、线圈与照片拼贴。数据、权限和写入都由日记页负责。
function createDiaryBook({ esc, moodOf, ballMeta, face, visibility, maxImages, onAction }) {
  const view = document.getElementById('bookView');
  const paper = document.getElementById('bookPaper');
  const prev = document.getElementById('bookPrev');
  const next = document.getElementById('bookNext');
  const counter = document.getElementById('bookCounter');
  const small = matchMedia('(max-width: 740px)');
  let entries = [], first = 0;
  const perSpread = () => small.matches ? 1 : 2;

  function photoGridHtml(imgs) {
    if (!imgs.length) return '';
    return '<div class="photo-grid pg-' + imgs.length + '">' + imgs.map((src, i) =>
      '<button type="button" class="pg" data-book="photo" data-idx="' + i + '">' +
      '<img src="' + esc(src) + '" alt="查看第' + (i + 1) + '张照片" loading="lazy"></button>'
    ).join('') + '</div>';
  }

  function bookLeafHtml(d, side) {
    if (!d) return '<div class="nb-leaf nb-right nb-blank">' +
      '<img src="assets/earth.webp" alt=""><p>写下新的故事</p>' +
      '<button type="button" data-book="write">＋ 写日记</button></div>';
    const m = moodOf(d.mood), ball = ballMeta(d), date = new Date(d.ts);
    const imgs = d.images || [], scope = visibility[d.visibility];
    const stamp = date.getFullYear() + '年' + (date.getMonth()+1) + '月' + date.getDate() + '日';
    const weekday = '星期' + '日一二三四五六'[date.getDay()];
    const time = date.toTimeString().slice(0, 5);
    return `<article class="nb-leaf nb-${side}" data-entry="${esc(d.id)}" style="--mc:${m.color};--tone:${ball.color}">
      <header class="nb-head">
        <time datetime="${date.toISOString()}">${stamp} · ${weekday}</time>
        <span class="nb-mood" title="${ball.label}">${face(m.id)}${m.label}</span>
      </header>
      <div class="nb-scroll" tabindex="0" role="region" aria-label="${stamp}的日记">
        <h2 class="nb-title">${esc(d.title || (d.body ? '无题日记' : '今日照片'))}</h2>
        <div class="nb-byline">${time}${d.updatedAt ? ' · 已编辑' : ''}　${scope.icon} ${scope.label}</div>
        <div class="nb-body">${esc(d.body || '')}</div>
        ${photoGridHtml(imgs)}
      </div>
      <footer class="nb-actions">
        ${imgs.length < maxImages ? '<button type="button" data-book="add" class="nb-plus" title="给这一页加照片" aria-label="添加照片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5H2v16h18v-3M5 18l5-6 3 3 2-2 5 5M15 6h7m-3.5-3.5v7"/><circle cx="8" cy="8" r="1.6"/></svg></button>' : ''}
        <button type="button" data-book="edit">编辑</button>
        <button type="button" data-book="comments">评论 ${(d.comments || []).length}</button>
        <button type="button" data-book="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16l13-8z" fill="currentColor"/></svg>看漫剧</button>
      </footer>
    </article>`;
  }

  function paint(direction = 0) {
    const size = perSpread();
    first -= first % size;
    paper.innerHTML = bookLeafHtml(entries[first], 'left') +
      '<div class="nb-coil" aria-hidden="true">' + '<i></i>'.repeat(10) + '</div>' +
      (size === 2 ? bookLeafHtml(entries[first + 1], 'right') : '');
    const end = Math.min(first + size, entries.length);
    counter.textContent = (first + 1) + (end > first + 1 ? ' – ' + end : '') + ' / ' + entries.length;
    prev.disabled = first === 0;
    next.disabled = end === entries.length;
    paper.dataset.turn = direction > 0 ? 'next' : direction < 0 ? 'prev' : '';
  }
  function turn(direction) {
    const index = first + perSpread() * direction;
    if (index < 0 || index >= entries.length) return;
    first = index;
    paint(direction);
  }
  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  small.addEventListener('change', () => { if (entries.length) paint(); });
  paper.addEventListener('click', e => {
    const button = e.target.closest('[data-book]');
    if (!button) return;
    const leaf = button.closest('[data-entry]');
    onAction(button.dataset.book, leaf && leaf.dataset.entry, Number(button.dataset.idx));
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !view.getClientRects().length ||
        e.target.closest('input, textarea, select, [contenteditable]') ||
        document.querySelector('.modal-mask:not(.hidden),#imgModal:not(.hidden),dialog[open]')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      turn(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  let start;
  paper.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  paper.addEventListener('touchend', e => {
    if (!start) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
  }, {passive:true});

  return function renderBook(list, targetId) {
    const anchor = targetId || entries[first]?.id;
    entries = list;
    first = Math.max(0, entries.findIndex(d => d.id === anchor));
    view.classList.toggle('hidden', !entries.length);
    if (!entries.length) { paper.replaceChildren(); return; }
    paint();
    // Point to the exact result even when the other entry on this spread is similar.
    if (targetId) {
      const target = [...paper.querySelectorAll('[data-entry]')].find(leaf => leaf.dataset.entry === targetId);
      if (target) {
        target.setAttribute('data-current','');
        setTimeout(() => target.removeAttribute('data-current'), 3600);
      }
    }
  };
}
