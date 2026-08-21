// utils/stats.js
// 累计统计 + 每日打卡 + 成就（本地 wx.setStorage）
const STATS_KEY = 'mb_stats';      // { created, reheated, sandwiches }
const CHECKIN_KEY = 'mb_checkin';  // { lastDate, streak, best }

function get(key, def) {
  const v = wx.getStorageSync(key);
  return (v === '' || v === undefined || v === null) ? def : v;
}
function set(key, val) { wx.setStorageSync(key, val); }

function fmt(d) {
  const m = ('0' + (d.getMonth() + 1)).slice(-2);
  const day = ('0' + d.getDate()).slice(-2);
  return d.getFullYear() + '-' + m + '-' + day;
}
function todayStr() { return fmt(new Date()); }
function yesterdayStr() { return fmt(new Date(Date.now() - 86400000)); }

// 累计统计
function getStats() {
  const s = get(STATS_KEY, { created: 0, reheated: 0, sandwiches: 0 });
  return { created: s.created || 0, reheated: s.reheated || 0, sandwiches: s.sandwiches || 0 };
}
function bump(key, n) {
  const s = get(STATS_KEY, { created: 0, reheated: 0, sandwiches: 0 });
  s[key] = (s[key] || 0) + (n || 1);
  set(STATS_KEY, s);
}

// 打卡
function getCheckin() {
  const c = get(CHECKIN_KEY, { lastDate: '', streak: 0, best: 0 });
  return {
    lastDate: c.lastDate || '',
    streak: c.streak || 0,
    best: c.best || 0,
    todayChecked: c.lastDate === todayStr()
  };
}
function checkin() {
  const c = get(CHECKIN_KEY, { lastDate: '', streak: 0, best: 0 });
  if (c.lastDate === todayStr()) return getCheckin(); // 今天已打卡
  const streak = (c.lastDate === yesterdayStr()) ? (c.streak + 1) : 1;
  const best = Math.max(c.best || 0, streak);
  set(CHECKIN_KEY, { lastDate: todayStr(), streak: streak, best: best });
  return getCheckin();
}

// 成就
function achievements() {
  const s = getStats();
  const q = require('./quest.js').getProgress();
  const c = getCheckin();
  return [
    { icon: '🍞', name: '第一炉', done: s.created >= 1, desc: '烤出第一块面包' },
    { icon: '🔥', name: '复烤达人', done: s.reheated >= 10, desc: '累计复烤 10 次' },
    { icon: '🥪', name: '三明治大师', done: s.sandwiches >= 3, desc: '合成 3 个三明治' },
    { icon: '⚔️', name: '降妖新星', done: q.defeated >= 10, desc: '击败 10 个作业妖怪' },
    { icon: '📅', name: '坚持不懈', done: c.streak >= 7, desc: '连续打卡 7 天' }
  ];
}

module.exports = {
  getStats: getStats,
  bump: bump,
  getCheckin: getCheckin,
  checkin: checkin,
  achievements: achievements,
  fmt: fmt,
  todayStr: todayStr
};
