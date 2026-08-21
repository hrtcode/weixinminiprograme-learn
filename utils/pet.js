// utils/pet.js
// 《我的宠物》：电子宠物（本地单人版）
//
// 饼干经济：饼干来自 降妖击败 / 烤面包 / 复烤 / 早起打卡（见各模块调用 pet.addCookies）
// 太久不喂会饿：饱食度随时间下降；饿了心情掉，归零会生病，需要喂食恢复
// 动作：喂食(耗饼干)/抚摸/玩耍/睡觉/洗澡/散步/训练/礼物(耗饼干)
// 升级：经验满 100 升级，每 3 级进化一次（emoji 变化）

const KEY = 'mb_pet';

const SPECIES = {
  cat:    { label: '喵喵', stages: ['🐱', '😺', '🐈', '🦁'] },
  dog:    { label: '汪汪', stages: ['🐶', '🐕', '🦮', '🐺'] },
  rabbit: { label: '兔兔', stages: ['🐰', '🐇', '🐇', '🦔'] },
  bear:   { label: '熊熊', stages: ['🐻', '🐻‍❄️', '🐼', '🐨'] },
  chick:  { label: '鸡鸡', stages: ['🐤', '🐥', '🐣', '🐔'] }
};
const SPECIES_KEYS = Object.keys(SPECIES);
const STAGE_LABELS = ['宝宝', '少年', '成年', '长老'];

const HUNGER_DECAY = 0.18;  // 饱食 /min（醒着）
const MOOD_DECAY = 0.04;    // 心情 /min
const HUNGRY_MOOD = 0.18;   // 饿了额外掉心情 /min
const ENERGY_REGEN = 0.03;  // 精力回复 /min（醒着）
const SLEEP_ENERGY = 0.22;  // 精力回复 /min（睡着）
const SLEEP_HUNGER = 0.05;  // 饱食下降 /min（睡着，饿得慢）

function get(key, def) {
  const v = wx.getStorageSync(key);
  return (v === '' || v === undefined || v === null) ? def : v;
}
function set(key, val) { wx.setStorageSync(key, val); }
function nowMin() { return Math.floor(Date.now() / 60000); }

function defaultPet() {
  const sp = SPECIES_KEYS[Math.floor(Math.random() * SPECIES_KEYS.length)];
  return {
    species: sp,
    name: SPECIES[sp].label,
    level: 1, exp: 0,
    hunger: 80, mood: 80, energy: 80,
    cookies: 0,
    sick: false,
    sleeping: false,
    lastMin: nowMin()
  };
}

function ensure() {
  let p = get(KEY, null);
  if (!p || !p.species) { p = defaultPet(); set(KEY, p); }
  return tick(p);
}
function save(p) { set(KEY, p); }

// 按真实流逝时间衰减
function tick(p) {
  const nm = nowMin();
  let diff = nm - (p.lastMin || nm);
  if (diff < 0) diff = 0;
  if (diff > 0) {
    if (p.sleeping) {
      p.energy = Math.min(100, p.energy + SLEEP_ENERGY * diff);
      p.hunger = Math.max(0, p.hunger - SLEEP_HUNGER * diff);
    } else {
      p.energy = Math.min(100, p.energy + ENERGY_REGEN * diff);
      p.hunger = Math.max(0, p.hunger - HUNGER_DECAY * diff);
    }
    const md = MOOD_DECAY * diff + (p.hunger < 20 ? HUNGRY_MOOD * diff : 0);
    p.mood = Math.max(0, p.mood - md);
    if (p.hunger <= 0) p.sick = true;
    p.lastMin = nm;
    save(p);
  }
  return p;
}

function getPet() { return tick(ensure()); }
function stageIndex(p) { return Math.min(STAGE_LABELS.length - 1, Math.floor((p.level - 1) / 3)); }
function emojiOf(p) {
  const arr = (SPECIES[p.species] && SPECIES[p.species].stages) || ['🐱'];
  return arr[stageIndex(p)] || arr[arr.length - 1];
}
function stageLabel(p) { return STAGE_LABELS[stageIndex(p)]; }
function statusOf(p) {
  if (p.sleeping) return 'sleeping';
  if (p.sick) return 'sick';
  if (p.hunger < 20) return 'hungry';
  if (p.mood > 70) return 'happy';
  return 'normal';
}
function statusText(p) {
  const s = statusOf(p);
  if (s === 'sleeping') return '呼呼大睡中 😴';
  if (s === 'sick') return '肚子饿坏啦，喂点吃的吧 🤒';
  if (s === 'hungry') return '好饿，快喂我！🍪';
  if (s === 'happy') return '超开心，陪我玩吧！😸';
  return '状态不错～';
}
function addExp(p, n) {
  p.exp += n;
  while (p.exp >= 100) { p.exp -= 100; p.level += 1; }
  save(p);
}
function addCookies(n) { const p = ensure(); p.cookies += (n || 0); save(p); return p.cookies; }

// ---- 动作 ----
function feed() {
  const p = ensure();
  if (p.cookies < 1) return { ok: false, reason: 'no_cookie', pet: p };
  p.cookies -= 1;
  p.hunger = Math.min(100, p.hunger + 30);
  p.mood = Math.min(100, p.mood + 6);
  if (p.hunger > 20) p.sick = false;
  addExp(p, 1);
  save(p);
  return { ok: true, pet: p };
}
function stroke() { const p = ensure(); p.mood = Math.min(100, p.mood + 10); addExp(p, 2); save(p); return p; }
function play() {
  const p = ensure();
  if (p.energy < 10) return { ok: false, reason: 'low_energy', pet: p };
  p.mood = Math.min(100, p.mood + 16);
  p.energy = Math.max(0, p.energy - 10);
  addExp(p, 5);
  save(p);
  return { ok: true, pet: p };
}
function setSleep(on) {
  const p = ensure();
  p.sleeping = !!on;
  if (!on) { p.energy = Math.min(100, p.energy + 20); p.hunger = Math.max(0, p.hunger - 4); addExp(p, 2); }
  save(p);
  return p;
}
function bath() { const p = ensure(); p.mood = Math.min(100, p.mood + 8); addExp(p, 2); save(p); return p; }
function walk() {
  const p = ensure();
  if (p.energy < 5) return { ok: false, reason: 'low_energy', pet: p };
  p.energy = Math.max(0, p.energy - 5);
  p.mood = Math.min(100, p.mood + 10);
  let evt = { text: '悠闲地溜达了一圈～' };
  const r = Math.random();
  if (r < 0.4) { const g = 1 + Math.floor(Math.random() * 3); p.cookies += g; evt = { text: '散步捡到 ' + g + ' 块饼干 🍪' }; }
  else if (r < 0.7) { p.mood = Math.min(100, p.mood + 6); evt = { text: '遇到小伙伴，一起玩真开心 🤝' }; }
  addExp(p, 3);
  save(p);
  return { ok: true, pet: p, event: evt };
}
function train() {
  const p = ensure();
  if (p.energy < 10) return { ok: false, reason: 'low_energy', pet: p };
  p.energy = Math.max(0, p.energy - 10);
  p.mood = Math.min(100, p.mood + 3);
  addExp(p, 15);
  save(p);
  return { ok: true, pet: p };
}
function gift() {
  const p = ensure();
  if (p.cookies < 5) return { ok: false, reason: 'no_cookie', pet: p };
  p.cookies -= 5;
  p.mood = Math.min(100, p.mood + 26);
  addExp(p, 3);
  save(p);
  return { ok: true, pet: p };
}
function rename(name) { const p = ensure(); p.name = (name || '').trim() || p.name; save(p); return p; }

// 物种清单（供「换宠物」选择器使用）
function speciesList() {
  return SPECIES_KEYS.map(function (k) {
    return { key: k, label: SPECIES[k].label };
  });
}
// 换物种：保留等级/经验/饼干/饱食/心情/精力，仅更换外观
function switchSpecies(sp) {
  if (!SPECIES[sp]) return ensure();
  const p = ensure();
  p.species = sp;
  save(p);
  return p;
}

module.exports = {
  SPECIES: SPECIES,
  getPet: getPet,
  emojiOf: emojiOf,
  stageLabel: stageLabel,
  statusOf: statusOf,
  statusText: statusText,
  addCookies: addCookies,
  feed: feed,
  stroke: stroke,
  play: play,
  setSleep: setSleep,
  bath: bath,
  walk: walk,
  train: train,
  gift: gift,
  rename: rename,
  speciesList: speciesList,
  switchSpecies: switchSpecies
};
