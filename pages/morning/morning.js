// pages/morning/morning.js
const morning = require('../../utils/morning.js');

Page({
  data: {
    checkedIn: false,
    photoPath: '',
    goal: '',
    buddy: '',
    myDone: false,
    buddyDone: false,
    doubleAwarded: false,
    windowOpen: false,
    points: 0,
    cards: 0,
    roster: [],
    newBuddy: '',
    resting: false,
    restRemain: 0,
    restText: '5:00'
  },

  onShow: function () {
    this.load();
  },

  load: function () {
    const st = morning.getState();
    this.setData({
      checkedIn: st.checkedIn,
      photoPath: st.photoPath || '',
      goal: st.goal || '',
      buddy: st.buddy || '',
      myDone: st.myDone,
      buddyDone: st.buddyDone,
      doubleAwarded: st.doubleAwarded,
      windowOpen: morning.windowOpen(),
      points: morning.getPoints(),
      cards: morning.getCards(),
      roster: morning.getRoster()
    });
  },

  onGoal: function (e) { this.setData({ goal: e.detail.value }); },
  onNewBuddy: function (e) { this.setData({ newBuddy: e.detail.value }); },

  choosePhoto: function () {
    const self = this;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success: function (res) {
        const p = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (p) self.setData({ photoPath: p });
      }
    });
  },

  doCheckIn: function () {
    const self = this;
    if (this.data.checkedIn) return;
    const goal = (this.data.goal || '').trim();
    if (!goal) { wx.showToast({ title: '先写今天的小目标', icon: 'none' }); return; }

    const run = function () {
      const r = morning.checkIn(self.data.photoPath, goal);
      self.setData({
        checkedIn: true,
        photoPath: r.state.photoPath,
        goal: r.state.goal,
        buddy: r.state.buddy,
        points: r.points
      });
      wx.showToast({ title: '起床成功 +' + r.gain + '积分', icon: 'success' });
      // 之后自动进入作业降妖记，开始专注
      setTimeout(function () { wx.switchTab({ url: '/pages/quest/quest' }); }, 1200);
    };

    if (!this.data.windowOpen) {
      wx.showModal({
        title: '补卡模式',
        content: '现在不是 6:00-7:30 的起床窗口，按补卡处理，积分减半（+' + Math.floor(morning.BASE_POINTS / 2) + '）。仍要继续吗？',
        success: function (res) { if (res.confirm) run(); }
      });
    } else {
      run();
    }
  },

  toggleMyDone: function () {
    const r = morning.setMyDone(!this.data.myDone);
    this.setData({ myDone: r.state.myDone, points: r.points });
    if (r.state.myDone && r.gained) wx.showToast({ title: '目标完成 +' + r.gained + '积分', icon: 'none' });
  },

  toggleBuddyDone: function () {
    const r = morning.setBuddyDone(!this.data.buddyDone);
    if (r.locked) { wx.showToast({ title: '21:00 后不能再打卡啦', icon: 'none' }); return; }
    this.setData({ buddyDone: r.state.buddyDone, points: r.points });
    if (r.state.doubleAwarded) wx.showToast({ title: '🎉 双方完成，双倍积分！', icon: 'none' });
    else if (r.gained) wx.showToast({ title: '搭子完成 +' + r.gained + '积分', icon: 'none' });
  },

  goQuest: function () { wx.switchTab({ url: '/pages/quest/quest' }); },

  redeemCard: function () {
    if (this.data.points < morning.CARD_COST) {
      wx.showToast({ title: '积分不足（需' + morning.CARD_COST + '）', icon: 'none' });
      return;
    }
    const r = morning.redeemCard();
    this.setData({ points: r.points, cards: r.cards });
    wx.showToast({ title: '兑换成功 🛡️', icon: 'success' });
  },

  useCard: function () {
    if (this.data.cards <= 0) { wx.showToast({ title: '没有免打扰卡', icon: 'none' }); return; }
    if (this.data.resting) return;
    const self = this;
    wx.showModal({
      title: '🛡️ 使用免打扰卡',
      content: '开启5分钟「爸妈请勿打扰」模式，安心搞学习～',
      success: function (res) {
        if (!res.confirm) return;
        morning.setCards(morning.getCards() - 1);
        self.setData({ cards: morning.getCards(), resting: true, restRemain: 300, restText: '5:00' });
        self.startRest();
      }
    });
  },

  startRest: function () {
    const self = this;
    this._restTimer = setInterval(function () {
      let r = self.data.restRemain - 1;
      if (r <= 0) {
        clearInterval(self._restTimer);
        self._restTimer = null;
        self.setData({ resting: false, restRemain: 0, restText: '5:00' });
        wx.showToast({ title: '免打扰结束，继续加油！', icon: 'none' });
        return;
      }
      const m = Math.floor(r / 60), s = r % 60;
      self.setData({ restRemain: r, restText: m + ':' + (s < 10 ? '0' : '') + s });
    }, 1000);
  },

  addBuddy: function () {
    const name = (this.data.newBuddy || '').trim();
    if (!name) return;
    this.setData({ roster: morning.addBuddy(name), newBuddy: '' });
  },
  removeBuddy: function (e) {
    const name = e.currentTarget.dataset.name;
    this.setData({ roster: morning.removeBuddy(name) });
  },

  // 阻止冒泡
  noop: function () {},

  onUnload: function () { if (this._restTimer) clearInterval(this._restTimer); }
});
