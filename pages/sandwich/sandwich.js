// pages/sandwich/sandwich.js
const storage = require('../../utils/storage.js');

Page({
  data: {
    freshCount: 0,
    medalCount: 0,
    sandwichCount: 0,
    canMake: false,
    resting: false,
    restRemain: 0,
    restText: '5:00'
  },

  onShow: function () {
    this.loadData();
  },

  loadData: function () {
    const list = storage.refreshBreads(storage.getBreads());
    storage.saveBreads(list);
    const fresh = list.filter(function (b) { return b.fresh; });
    this.setData({
      freshCount: fresh.length,
      medalCount: storage.getMedals(),
      sandwichCount: storage.getSandwiches(),
      canMake: fresh.length >= 5 && !this.data.resting
    });
  },

  make: function () {
    if (this.data.freshCount < 5) {
      wx.showToast({ title: '需要5块新鲜面包', icon: 'none' });
      return;
    }
    const self = this;
    wx.showModal({
      title: '🥪 合成学霸三明治',
      content: '将消耗5块最早过期的新鲜面包（视为已掌握），换取1枚免死金牌。确定吗？',
      success: function (res) {
        if (!res.confirm) return;
        storage.synthesizeSandwich();
        wx.showToast({ title: '三明治做好啦 🥪', icon: 'success' });
        self.loadData();
      }
    });
  },

  useMedal: function () {
    if (this.data.medalCount <= 0) {
      wx.showToast({ title: '还没有免死金牌', icon: 'none' });
      return;
    }
    if (this.data.resting) return;
    const self = this;
    wx.showModal({
      title: '🏅 使用免死金牌',
      content: '开始5分钟休息，放下作业放松一下吧～',
      success: function (res) {
        if (!res.confirm) return;
        storage.setMedals(storage.getMedals() - 1);
        self.setData({
          medalCount: storage.getMedals(),
          resting: true,
          restRemain: 300,
          restText: '5:00',
          canMake: false
        });
        self.startRest();
      }
    });
  },

  startRest: function () {
    const self = this;
    this.timer = setInterval(function () {
      let r = self.data.restRemain - 1;
      if (r <= 0) {
        clearInterval(self.timer);
        self.timer = null;
        self.setData({ resting: false, restRemain: 0, restText: '5:00' });
        self.loadData();
        wx.showToast({ title: '休息结束，继续加油！', icon: 'none' });
        return;
      }
      const m = Math.floor(r / 60);
      const s = r % 60;
      self.setData({ restRemain: r, restText: m + ':' + (s < 10 ? '0' : '') + s });
    }, 1000);
  },

  onUnload: function () {
    if (this.timer) clearInterval(this.timer);
  }
});
