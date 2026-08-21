// pages/quest/quest.js
// 《作业降妖记》：作业 = 妖怪，专注倒计时 + 暴击/平局/战败
const quest = require('../../utils/quest.js');
const morning = require('../../utils/morning.js');
const pet = require('../../utils/pet.js');

Page({
  data: {
    quests: [],
    progress: {},
    treasures: [],
    // 新妖怪表单
    name: '',
    minutes: 30,
    // 进行中的降妖
    active: null,
    remainText: '--:--',
    running: false,
    overtime: false,
    result: null
  },

  onShow: function () {
    this.load();
  },

  load: function () {
    this.setData({
      quests: quest.getQuests(),
      progress: quest.getProgress(),
      treasures: quest.getProgress().treasures
    });
  },

  onName: function (e) { this.setData({ name: e.detail.value }); },
  onMinutes: function (e) { this.setData({ minutes: parseInt(e.detail.value, 10) || 30 }); },

  addQuest: function () {
    const name = (this.data.name || '').trim();
    if (!name) { wx.showToast({ title: '给妖怪起个名', icon: 'none' }); return; }
    quest.addQuest(name, this.data.minutes);
    this.setData({ name: '' });
    this.load();
    wx.showToast({ title: '妖怪出现了 👹', icon: 'none' });
  },

  removeQuest: function (e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '放走妖怪',
      content: '确定把这个作业妖怪放走吗？',
      confirmColor: '#e57373',
      success: function (res) {
        if (res.confirm) {
          quest.removeQuest(id);
          wx.showToast({ title: '已放走', icon: 'none' });
        }
      }
    });
  },

  startQuest: function (e) {
    if (this.data.running) return;
    const id = e.currentTarget.dataset.id;
    const q = this.data.quests.find(function (x) { return x.id === id; });
    if (!q) return;
    const now = Date.now();
    this.setData({
      active: { id: q.id, name: q.name, startAt: now, deadline: now + q.minutes * 60000 },
      running: true,
      overtime: false,
      result: null
    });
    this._finishHandled = false;
    this.startTimer();
    // 切出小程序 → 战败
    const self = this;
    this._onAppHide = function () {
      if (self.data.active && !self._finishHandled) self.settle('defeat');
    };
    wx.onAppHide(this._onAppHide);
  },

  startTimer: function () {
    const self = this;
    clearInterval(this._timer);
    this._timer = setInterval(function () {
      if (!self.data.active) return;
      const remain = self.data.active.deadline - Date.now();
      if (remain <= 0) {
        clearInterval(self._timer);
        self.setData({ remainText: '00:00', overtime: true });
        return;
      }
      const m = Math.floor(remain / 60000);
      const s = Math.floor((remain % 60000) / 1000);
      self.setData({ remainText: m + ':' + ('0' + s).slice(-2) });
    }, 1000);
  },

  finishEarly: function () { this.settle('critical'); },
  finishDraw: function () { this.settle('draw'); },
  giveUp: function () { this.settle('defeat'); },

  settle: function (outcome) {
    if (this._finishHandled) return;
    this._finishHandled = true;
    clearInterval(this._timer);
    if (this._onAppHide) wx.offAppHide(this._onAppHide);
    const id = this.data.active && this.data.active.id;
    const r = quest.settle(id, outcome);
    // 击败妖怪 = 完成今日早起目标（接《早起集结号》）+ 宠物饼干奖励
    if (r.defeated) {
      pet.addCookies(r.reward); // 降妖击败 → 宠物饼干（reward=10/6/3）
      const m = morning.recordFocus();
      let tip = '🍪 宠物 +' + r.reward + ' 饼干';
      if (m.state.checkedIn && m.gained) {
        tip += ' ｜ 📌 早起目标 +' + m.gained;
      }
      wx.showToast({ title: tip, icon: 'none' });
    }
    const labelMap = {
      critical: '暴击！提前完成',
      normal: '准时击败',
      draw: '平局（超时）',
      defeat: '战败（切出小程序）'
    };
    this.setData({
      running: false,
      active: null,
      overtime: false,
      progress: r.progress,
      result: { outcome: outcome, label: labelMap[outcome] || '', reward: r.reward }
    });
    this.load();
  },

  closeResult: function () { this.setData({ result: null }); },

  // 阻止冒泡
  noop: function () {},

  onUnload: function () {
    clearInterval(this._timer);
    if (this._onAppHide) wx.offAppHide(this._onAppHide);
  }
});
