// pages/stats/stats.js
const stats = require('../../utils/stats.js');
const quest = require('../../utils/quest.js');

Page({
  data: {
    stats: {},
    checkin: {},
    achievements: [],
    quest: {}
  },

  onShow: function () {
    this.load();
  },

  load: function () {
    this.setData({
      stats: stats.getStats(),
      checkin: stats.getCheckin(),
      achievements: stats.achievements(),
      quest: quest.getProgress()
    });
  },

  doCheckin: function () {
    const before = this.data.checkin.todayChecked;
    const c = stats.checkin();
    this.load();
    if (before) {
      wx.showToast({ title: '今天已经打过卡啦', icon: 'none' });
    } else {
      wx.showToast({ title: '打卡成功，连续 ' + c.streak + ' 天 🎉', icon: 'none' });
    }
  }
});
