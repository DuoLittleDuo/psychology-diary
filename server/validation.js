'use strict';

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, message = '数据格式有误，请检查后再试。', status = 400) {
  if (!condition) throw new ApiError(status, message);
}

const obj = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max) => typeof value === 'string' && value.length <= max &&
  !value.includes('\0') && value.isWellFormed();
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value) &&
  !Object.hasOwn(Object.prototype, value);
const time = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000;
const moods = ['happy', 'calm', 'down', 'anxious', 'tired', 'angry', 'hopeful'];
const tours = ['', 'snow', 'lake', 'city', 'island', 'desert', 'forest', 'terrace', 'aurora'];

function unique(items, field = 'id') {
  check(Array.isArray(items));
  const map = new Map();
  for (const item of items) {
    check(obj(item) && id(item[field]) && !map.has(item[field]));
    map.set(item[field], item);
  }
  return map;
}

function validateImages(images) {
  check(Array.isArray(images) && images.length <= 4, '最多添加四张图片。');
  for (const src of images) {
    check(text(src, 2500000) && /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(src),
      '请使用编辑器添加 JPEG、PNG 或 WebP 图片，单张编码不超过 250 万字符。');
  }
}

// Strip unknown fields. The server validates likes and comments separately from the entry.
function content(d) {
  check(id(d.id) && id(d.authorId) && time(d.ts));
  check(text(d.title, 30) && text(d.body, 2000), '日记标题或正文超长。');
  check(moods.includes(d.mood) && ['private', 'friends', 'public'].includes(d.visibility));
  const result = {
    id: d.id, authorId: d.authorId, ts: d.ts, title: d.title, body: d.body,
    mood: d.mood, visibility: d.visibility
  };
  if ('images' in d) {
    validateImages(d.images);
    result.images = d.images;
  }
  check(d.body.trim() || result.images?.length, '请输入日记内容或添加照片。');
  if ('tour' in d) {
    check(tours.includes(d.tour));
    result.tour = d.visibility === 'public' ? d.tour : '';
  }
  if ('swapPhotos' in d) result.swapPhotos = !!d.swapPhotos;
  if ('updatedAt' in d) {
    check(time(d.updatedAt));
    result.updatedAt = d.updatedAt;
  }
  if ('aiMood' in d) {
    check(text(d.aiMood, 20) && /^[a-z]+$/.test(d.aiMood));
    check(['local', 'ai', 'manual'].includes(d.aiMoodSrc));
    result.aiMood = d.aiMood;
    result.aiMoodSrc = d.aiMoodSrc;
  }
  if ('film' in d) {
    check(Array.isArray(d.film) && d.film.length === 4);
    result.film = d.film.map(shot => {
      check(obj(shot) && text(shot.line, 80) && shot.line.trim() &&
        Number.isInteger(shot.place) && shot.place >= 0 && shot.place < 12 &&
        ['heart', 'wave', 'idle'].includes(shot.act));
      return {line: shot.line, place: shot.place, act: shot.act};
    });
  }
  return result;
}

function comment(c, uid, thread) {
  check(c.uid === uid, '只能使用当前账号发表评论。', 403);
  check(text(c.text, 300) && c.text.trim() && time(c.ts), '请输入 1 至 300 字的评论。');
  const result = {id: c.id, uid, ts: c.ts, text: c.text};
  if ('replyTo' in c || 'replyToCid' in c) {
    const top = thread.get(c.replyToCid);
    check(top && !top.replyToCid && c.id !== top.id, '原评论已变更，请刷新后重试。', 409);
    const member = [...thread.values()].some(m =>
      m.id !== c.id && m.uid === c.replyTo && (m.id === top.id || m.replyToCid === top.id));
    check(member, '回复对象不属于该评论。');
    result.replyTo = c.replyTo;
    result.replyToCid = top.id;
  }
  return result;
}

// Model settings and other users' keys never enter the cloud snapshot.
function validateExtras(extras, uid) {
  check(obj(extras));
  const scrapPrefix = 'xq.scrap.v1.' + uid + '.';
  for (const [key, raw] of Object.entries(extras)) {
    check(text(raw, 9 * 1024 * 1024));
    if (key === 'xq.appearance.v1') {
      check(['pixel', 'classic'].includes(raw));
      continue;
    }
    if (key === 'xq.diary.cover' || key === 'xq.diary.style') {
      check(/^[a-z]{1,24}$/.test(raw));
      continue;
    }
    const draft = key === 'xq.draft.v1.' + uid ||
      (key.startsWith(scrapPrefix) && /^\d{4}-\d{2}-\d{2}\.[a-zA-Z0-9_-]{1,80}$/.test(key.slice(scrapPrefix.length)));
    check(draft || ['xqpet.planet', 'earth-atlas-v1', 'xq.focus.v1.' + uid, 'xq.adventure.v1.' + uid].includes(key),
      '包含不允许同步的存储项。');
    let value;
    try { value = JSON.parse(raw); } catch { check(false, '存档格式无效。'); }
    check(obj(value));
    const stack = [value];
    while (stack.length) {
      for (const [name, entry] of Object.entries(stack.pop())) {
        check(!/^(password|pwd|api[_-]?key|key|token|secret|__proto__|constructor|prototype)$/i.test(name),
          '存档中包含不允许上传的字段。');
        if (entry && typeof entry === 'object') stack.push(entry);
      }
    }
    if (draft) {
      check(text(value.title ?? '', 30) && text(value.body ?? '', 2000));
      if (value.images) validateImages(value.images);
    }
  }
  return extras;
}

module.exports = { ApiError, check, obj, text, id, time, unique, content, comment, validateExtras };
