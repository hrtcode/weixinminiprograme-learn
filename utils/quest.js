// utils/quest.js
// 《作业降妖记》：作业 = 妖怪，专注倒计时 + 暴击/平局/战败 + 金币/生命 + 冷知识宝箱
const QUESTS_KEY = 'mb_quests';
const PROG_KEY = 'mb_quest_progress'; // { coins, hp, defeated, treasures: [] }

function get(key, def) {
  const v = wx.getStorageSync(key);
  return (v === '' || v === undefined || v === null) ? def : v;
}
function set(key, val) { wx.setStorageSync(key, val); }

function uid() { return 'q_' + Date.now() + '_' + Math.floor(Math.random() * 10000); }

// 六年级冷知识 / 学长学姐踩坑提醒
const TREASURES = [
  '语文：说明文常用的说明方法有举例子、列数字、打比方、作比较、分类别。',
  '数学：分数除以一个数，等于乘这个数的倒数（除数不为 0）。',
  '英语：第三人称单数动词要加 s/es，比如 he goes。',
  '科学：水在 4℃ 时密度最大。',
  '历史：唐朝的「贞观之治」是唐太宗李世民时期。',
  '地理：中国最大的淡水湖是鄱阳湖。',
  '学长提醒：考试先做会做的题，难题留到最后。',
  '学姐提醒：错题本要定期回头看，不然等于白记。',
  '语文：四大名著是《西游记》《水浒传》《三国演义》《红楼梦》。',
  '数学：圆的面积公式 S = πr²。'
];

function getProgress() {
  const p = get(PROG_KEY, { coins: 0, hp: 100, defeated: 0, treasures: [] });
  return { coins: p.coins || 0, hp: p.hp || 100, defeated: p.defeated || 0, treasures: p.treasures || [] };
}
function saveProgress(p) { set(PROG_KEY, p); }

function getQuests() { return get(QUESTS_KEY, []); }
function saveQuests(list) { set(QUESTS_KEY, list); }

function addQuest(name, minutes) {
  const list = getQuests();
  list.unshift({ id: uid(), name: name, minutes: minutes, status: 'todo', createdAt: Date.now() });
  saveQuests(list);
  return list;
}

function removeQuest(id) {
  saveQuests(getQuests().filter(function (q) { return q.id !== id; }));
}

// 结算。outcome: critical(暴击) | normal(准时) | draw(超时平局) | defeat(切出战败)
function settle(id, outcome) {
  const list = getQuests();
  const q = list.find(function (x) { return x.id === id; });
  if (!q) return { reward: 0, defeated: false, progress: getProgress() };
  const p = getProgress();
  let reward = 0;
  let defeated = false;
  if (outcome === 'critical') { reward = 10; defeated = true; q.status = 'done'; }
  else if (outcome === 'normal') { reward = 6; defeated = true; q.status = 'done'; }
  else if (outcome === 'draw') { reward = 3; defeated = true; q.status = 'done'; }
  else if (outcome === 'defeat') { reward = 0; defeated = false; q.status = 'failed'; p.hp = Math.max(0, p.hp - 20); }
  p.coins += reward;
  if (defeated) {
    p.defeated += 1;
    // 每击败 10 个妖怪解锁一个冷知识
    if (p.defeated % 10 === 0) {
      const idx = Math.floor(p.defeated / 10) - 1;
      const t = TREASURES[idx % TREASURES.length];
      if (t && p.treasures.indexOf(t) < 0) p.treasures.push(t);
    }
  }
  saveQuests(list);
  saveProgress(p);
  return { reward: reward, defeated: defeated, progress: getProgress() };
}

module.exports = {
  getProgress: getProgress,
  getQuests: getQuests,
  addQuest: addQuest,
  removeQuest: removeQuest,
  settle: settle,
  TREASURES: TREASURES
};
