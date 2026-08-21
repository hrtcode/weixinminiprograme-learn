// pages/add/add.js
const storage = require('../../utils/storage.js');

Page({
  data: {
    name: '',
    content: '',
    quiz: '',
    answer: '',
    diffIndex: 0,
    difficulty: 'easy',
    currentDiffLabel: '简单 · 3天',
    diffOptions: [
      { value: 'easy', label: '简单 · 3天' },
      { value: 'medium', label: '中等 · 7天' },
      { value: 'hard', label: '困难 · 15天' }
    ]
  },

  onName: function (e) { this.setData({ name: e.detail.value }); },
  onContent: function (e) { this.setData({ content: e.detail.value }); },
  onQuiz: function (e) { this.setData({ quiz: e.detail.value }); },
  onAnswer: function (e) { this.setData({ answer: e.detail.value }); },

  onDiff: function (e) {
    const i = e.detail.value;
    this.setData({
      diffIndex: i,
      difficulty: this.data.diffOptions[i].value,
      currentDiffLabel: this.data.diffOptions[i].label
    });
  },

  submit: function () {
    const d = this.data;
    if (!d.name.trim()) {
      wx.showToast({ title: '给面包起个名字', icon: 'none' });
      return;
    }
    if (d.quiz.trim() && !d.answer.trim()) {
      wx.showToast({ title: '有自测题就要填答案哦', icon: 'none' });
      return;
    }
    const list = storage.getBreads();
    list.unshift(storage.makeBread({
      name: d.name.trim(),
      content: d.content.trim(),
      difficulty: d.difficulty,
      quiz: d.quiz.trim(),
      answer: d.answer.trim()
    }));
    storage.saveBreads(list);
    wx.showToast({ title: '烤好啦 🍞 宠物+1🍪', icon: 'success' });
    setTimeout(function () { wx.navigateBack(); }, 600);
  }
});
