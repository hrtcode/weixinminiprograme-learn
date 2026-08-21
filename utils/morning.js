// utils/morning.js
// 《早起集结号》：起床打卡 + 学习搭子 + 积分 + 免打扰卡（本地单人原型）
//
// ⚠️ 关于「社交监督」的诚实说明：
//   真正的「随机两两配对 / 搭子是否完成」需要多人共享数据（云开发或自建后端），
//   你当前未成年的账号无法开通云，所以这里是【本地模拟】：
//     - 搭子：从你维护的好友名单里随机抽一个（名单空则用默认池）
//     - 搭子是否完成：由你手动标记（模拟对方上报）
//   等你有云后，把 pickBuddy() / setBuddyDone() 换成云端查询即可，其余逻辑不变。

const pet = require('./pet.js');         // 早起打卡也犒劳一下宠物

const STATE_KEY = 'mb_morning_state';   // 当日打卡状态
const POINTS_KEY = 'mb_morning_points'; // 积分总额
const CARDS_KEY = 'mb_morning_cards';   // 免打扰卡数量
const ROSTER_KEY = 'mb_morning_roster'; // 好友/搭子名单

const BASE_POINTS = 10;   // 起床打卡基础分（窗口内）
const GOAL_POINTS = 5;    // 完成今日目标分
const DOUBLE_BONUS = 10;  // 双方都完成额外奖励（双倍）
const CARD_COST = 50;     // 免打扰卡兑换所需积分

const DEFAULT_BUDDIES = ['晨读小伙伴', '隔壁学霸', '神秘搭子', '早鸟同学'];

function get(key, def) {
  const v = wx.getStorageSync(key);
  return (v === '' || v === undefined || v === null) ? def : v;
}
function set(key, val) { wx.setStorageSync(key, val); }

function pad(n) { return ('0' + n).slice(-2); }
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function nowMinutes() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
// 起床窗口：6:00 - 7:30
function windowOpen() {
  const m = nowMinutes();
  return m >= 6 * 60 && m <= 7 * 60 + 30;
}
// 目标需在晚上 21:00 前完成才算数
function before9pm() {
  return new Date().getHours() < 21;
}

function getPoints() { return get(POINTS_KEY, 0); }
function addPoints(n) { const v = getPoints() + (n || 0); set(POINTS_KEY, v); return v; }
function getCards() { return get(CARDS_KEY, 0); }
function setCards(n) { set(CARDS_KEY, n); }

function getRoster() { return get(ROSTER_KEY, []); }
function addBuddy(name) {
  name = (name || '').trim();
  if (!name) return getRoster();
  const list = getRoster();
  if (list.indexOf(name) < 0) list.push(name);
  set(ROSTER_KEY, list);
  return list;
}
function removeBuddy(name) {
  const list = getRoster().filter(function (x) { return x !== name; });
  set(ROSTER_KEY, list);
  return list;
}

function pickBuddy() {
  const roster = getRoster();
  const pool = roster.length ? roster : DEFAULT_BUDDIES;
  return pool[Math.floor(Math.random() * pool.length)];
}

function emptyState() {
  return {
    date: todayStr(), checkedIn: false, photoPath: '', goal: '',
    buddy: '', myDone: false, buddyDone: false, doubleAwarded: false, _goalAwarded: false
  };
}

// 每日状态，跨天自动重置
function getState() {
  const s = get(STATE_KEY, {});
  if (s.date !== todayStr()) return emptyState();
  return s;
}
function saveState(s) { set(STATE_KEY, s); }

// 起床打卡
function checkIn(photoPath, goal) {
  let s = getState();
  if (s.date !== todayStr()) s = emptyState();
  if (s.checkedIn) return { state: s, points: getPoints(), gain: 0, inWindow: windowOpen() };
  const open = windowOpen();
  const gain = open ? BASE_POINTS : Math.floor(BASE_POINTS / 2); // 非窗口补卡减半
  s.checkedIn = true;
  s.photoPath = photoPath || '';
  s.goal = (goal || '').trim();
  s.buddy = pickBuddy();
  s.myDone = false;
  s.buddyDone = false;
  s.doubleAwarded = false;
  s._goalAwarded = false;
  saveState(s);
  const points = addPoints(gain);
  const cookies = pet.addCookies(2); // 起床打卡 → 宠物 +2 饼干
  return { state: s, points: points, gain: gain, cookies: cookies, inWindow: open };
}

// 双方都完成 → 双倍奖励（仅触发一次）
function evaluateDouble(s) {
  if (s.myDone && s.buddyDone && !s.doubleAwarded) {
    s.doubleAwarded = true;
    addPoints(DOUBLE_BONUS);
    return DOUBLE_BONUS;
  }
  return 0;
}

// 标记「我完成了今日目标」
function setMyDone(done) {
  const s = getState();
  if (s.date !== todayStr() || !s.checkedIn) return { state: s, points: getPoints(), gained: 0 };
  s.myDone = !!done;
  let gained = 0;
  if (s.myDone) {
    if (!s._goalAwarded) { gained = GOAL_POINTS; s._goalAwarded = true; addPoints(gained); }
  } else {
    s._goalAwarded = false; // 撤销后允许再次获得
  }
  const dbl = evaluateDouble(s);
  saveState(s);
  return { state: s, points: getPoints(), gained: gained + dbl };
}

// 标记「搭子完成了」（模拟对方上报）
function setBuddyDone(done) {
  const s = getState();
  if (s.date !== todayStr() || !s.checkedIn) return { state: s, points: getPoints(), gained: 0 };
  if (!before9pm()) return { state: s, points: getPoints(), gained: 0, locked: true };
  s.buddyDone = !!done;
  const dbl = evaluateDouble(s);
  saveState(s);
  return { state: s, points: getPoints(), gained: dbl };
}

// 作业降妖记击败后调用：完成今日目标 + 积分
function recordFocus() {
  const s = getState();
  if (s.date !== todayStr() || !s.checkedIn) return { state: s, points: getPoints(), gained: 0 };
  if (!s.myDone) return setMyDone(true);
  return { state: s, points: getPoints(), gained: 0 };
}

// 兑换免打扰卡
function redeemCard() {
  if (getPoints() < CARD_COST) return { ok: false, points: getPoints(), cards: getCards() };
  addPoints(-CARD_COST);
  setCards(getCards() + 1);
  return { ok: true, points: getPoints(), cards: getCards() };
}

module.exports = {
  todayStr: todayStr,
  windowOpen: windowOpen,
  before9pm: before9pm,
  getState: getState,
  checkIn: checkIn,
  setMyDone: setMyDone,
  setBuddyDone: setBuddyDone,
  recordFocus: recordFocus,
  getPoints: getPoints,
  addPoints: addPoints,
  getCards: getCards,
  setCards: setCards,
  redeemCard: redeemCard,
  getRoster: getRoster,
  addBuddy: addBuddy,
  removeBuddy: removeBuddy,
  BASE_POINTS: BASE_POINTS,
  GOAL_POINTS: GOAL_POINTS,
  DOUBLE_BONUS: DOUBLE_BONUS,
  CARD_COST: CARD_COST
};
