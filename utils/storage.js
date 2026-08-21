// utils/storage.js
// 记忆面包工坊：数据存储 + 间隔重复（艾宾浩斯）核心逻辑
// 仅使用 wx.setStorage / wx.getStorageSync 持久化（单机单人版）
const stats = require('./stats.js');
const pet = require('./pet.js');

const BREADS_KEY = 'mb_breads';
const MEDAL_KEY = 'mb_medals';
const SANDWICH_KEY = 'mb_sandwiches';

// 难度 -> 复习周期（毫秒）
const INTERVALS = {
  easy: 3 * 24 * 60 * 60 * 1000,
  medium: 7 * 24 * 60 * 60 * 1000,
  hard: 15 * 24 * 60 * 60 * 1000
};

const DIFFICULTY_LABEL = { easy: '简单', medium: '中等', hard: '困难' };
const DIFFICULTY_DAYS = { easy: 3, medium: 7, hard: 15 };

// 可爱的面包 emoji 池
const BREAD_EMOJIS = ['🍞', '🥐', '🥖', '🧇', '🥯', '🍩', '🥨', '🧁', '🥧', '🍪'];

function getBreads() {
  return wx.getStorageSync(BREADS_KEY) || [];
}

function saveBreads(list) {
  wx.setStorageSync(BREADS_KEY, list);
}

function getMedals() {
  return wx.getStorageSync(MEDAL_KEY) || 0;
}

function setMedals(n) {
  wx.setStorageSync(MEDAL_KEY, Math.max(0, n));
}

function getSandwiches() {
  return wx.getStorageSync(SANDWICH_KEY) || 0;
}

function setSandwiches(n) {
  wx.setStorageSync(SANDWICH_KEY, Math.max(0, n));
}

// 烤一块新面包
function makeBread({ name, content, difficulty, quiz, answer }) {
  const now = Date.now();
  const interval = INTERVALS[difficulty] || INTERVALS.easy;
  stats.bump('created');
  pet.addCookies(1); // 烤新面包 → 宠物 +1 饼干
  return {
    id: 'b_' + now + '_' + Math.floor(Math.random() * 1000),
    name: name,
    content: content || '',
    difficulty: difficulty || 'easy',
    quiz: quiz || '',
    answer: answer || '',
    emoji: BREAD_EMOJIS[Math.floor(Math.random() * BREAD_EMOJIS.length)],
    createdAt: now,
    lastReviewAt: now,
    expireAt: now + interval,
    reviewCount: 0,
    fresh: true
  };
}

// 根据当前时间刷新过期状态（不落盘，调用方决定是否保存）
function refreshBreads(list) {
  const now = Date.now();
  return list.map(function (b) {
    if (b.fresh && now >= b.expireAt) {
      return Object.assign({}, b, { fresh: false });
    }
    return b;
  });
}

// 复烤：答对后恢复新鲜，并顺延下一个复习周期
function reheatBread(id) {
  const list = getBreads();
  const now = Date.now();
  const updated = list.map(function (b) {
    if (b.id === id) {
      const interval = INTERVALS[b.difficulty] || INTERVALS.easy;
      return Object.assign({}, b, {
        fresh: true,
        lastReviewAt: now,
        expireAt: now + interval,
        reviewCount: (b.reviewCount || 0) + 1
      });
    }
    return b;
  });
  saveBreads(updated);
  stats.bump('reheated');
  pet.addCookies(1); // 复烤成功 → 宠物 +1 饼干
  return updated;
}

// 删除一块面包
function removeBread(id) {
  const list = getBreads().filter(function (b) { return b.id !== id; });
  saveBreads(list);
  return list;
}

// 合成学霸三明治：消耗 5 块最早过期的新鲜面包，得 1 枚免死金牌
function synthesizeSandwich() {
  const list = getBreads();
  const fresh = list.filter(function (b) { return b.fresh; });
  if (fresh.length < 5) return false;
  const sorted = fresh.slice().sort(function (a, b) { return a.expireAt - b.expireAt; });
  const consumeIds = sorted.slice(0, 5).map(function (b) { return b.id; });
  const remain = list.filter(function (b) { return consumeIds.indexOf(b.id) === -1; });
  saveBreads(remain);
  setMedals(getMedals() + 1);
  setSandwiches(getSandwiches() + 1);
  stats.bump('sandwiches');
  pet.addCookies(3); // 合成学霸三明治额外奖励 → 宠物 +3 饼干
  return true;
}

// 格式化剩余时间
function formatRemain(ms) {
  if (ms <= 0) return '已过期';
  const day = Math.floor(ms / (24 * 3600 * 1000));
  const hour = Math.floor((ms % (24 * 3600 * 1000)) / (3600 * 1000));
  if (day > 0) return day + '天' + hour + '小时后过期';
  const min = Math.floor((ms % (3600 * 1000)) / 60000);
  if (hour > 0) return hour + '小时' + min + '分钟后过期';
  return Math.max(1, min) + '分钟后过期';
}

module.exports = {
  BREADS_KEY: BREADS_KEY,
  MEDAL_KEY: MEDAL_KEY,
  SANDWICH_KEY: SANDWICH_KEY,
  INTERVALS: INTERVALS,
  DIFFICULTY_LABEL: DIFFICULTY_LABEL,
  DIFFICULTY_DAYS: DIFFICULTY_DAYS,
  BREAD_EMOJIS: BREAD_EMOJIS,
  getBreads: getBreads,
  saveBreads: saveBreads,
  getMedals: getMedals,
  setMedals: setMedals,
  getSandwiches: getSandwiches,
  setSandwiches: setSandwiches,
  makeBread: makeBread,
  refreshBreads: refreshBreads,
  reheatBread: reheatBread,
  removeBread: removeBread,
  synthesizeSandwich: synthesizeSandwich,
  formatRemain: formatRemain
};
