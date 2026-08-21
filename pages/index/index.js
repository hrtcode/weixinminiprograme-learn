// pages/index/index.js
const storage = require('../../utils/storage.js');
const ai = require('../../services/ai.js');
const pet = require('../../utils/pet.js');

// 没有自测题、且 AI 不可用时，从题库抽一道随机小题兜底
const TRIVIA = [
  { q: '一年有多少个月？', a: '12' },
  { q: '中国的首都是哪里？', a: '北京' },
  { q: '一个星期有几天？', a: '7' },
  { q: '水的化学式是什么？', a: 'h2o' },
  { q: '平年一年有多少天？', a: '365' },
  { q: '三角形内角和是多少度？', a: '180' },
  { q: '光的三原色是？', a: '红绿蓝' },
  { q: '地球上最大的洋是哪个？', a: '太平洋' },
  { q: '圆周率π约等于几（取整数）？', a: '3' },
  { q: '一天有多少小时？', a: '24' }
];

function randomTrivia() {
  return TRIVIA[Math.floor(Math.random() * TRIVIA.length)];
}

Page({
  data: {
    breads: [],
    freshCount: 0,
    expiredCount: 0,
    totalCount: 0,
    medalCount: 0,
    // 宠物入口
    petEmoji: '🐱',
    petName: '宠物',
    petLevel: 1,
    petStage: '宝宝',
    petStatusText: '',
    petCookies: 0,
    diffLabel: storage.DIFFICULTY_LABEL,
    // 复烤弹窗
    showReview: false,
    reviewBread: null,
    reviewLoading: false,
    reviewQuestion: '',
    reviewExpected: '',
    reviewInput: '',
    reviewWrong: false,
    reviewSource: '',
    reviewDone: false,
    reviewWasExpired: false,
    reviewRemainText: ''
  },

  onShow: function () {
    this.loadData();
    // 记录当前已知过期面包，用于区分「新到期」与「已 dismiss」
    this._knownExpiredIds = (this.data.breads || [])
      .filter(function (b) { return !b.fresh; })
      .map(function (b) { return b.id; });
    this.autoOpenReview();
    this.loadPet();

    // 停留期间每 20s 检查是否有面包刚到期，自动弹出提醒
    const self = this;
    clearInterval(this._timer);
    this._timer = setInterval(function () {
      if (self.data.showReview) return;
      const before = self._knownExpiredIds || [];
      self.loadData();
      self.loadPet();
      const nowExpired = (self.data.breads || []).filter(function (b) { return !b.fresh; });
      const newIds = nowExpired
        .filter(function (b) { return before.indexOf(b.id) === -1; })
        .map(function (b) { return b.id; });
      self._knownExpiredIds = nowExpired.map(function (b) { return b.id; });
      if (newIds.length > 0) {
        const target = nowExpired.find(function (b) { return newIds.indexOf(b.id) >= 0; });
        self.prepareReview(target);
      }
    }, 20000);
  },

  onHide: function () {
    clearInterval(this._timer);
  },

  onUnload: function () {
    clearInterval(this._timer);
  },

  // 复习提醒：打开页面或刚复烤成功后，若有过期面包则直接弹出最紧急的一块
  autoOpenReview: function () {
    if (this.data.showReview) return;
    const target = (this.data.breads || []).find(function (b) { return !b.fresh; });
    if (target) this.prepareReview(target);
  },

  loadData: function () {
    let list = storage.refreshBreads(storage.getBreads());
    storage.saveBreads(list); // 落盘过期状态，让面包变灰

    const now = Date.now();
    const breads = list.map(function (b) {
      const remain = b.expireAt - now;
      return Object.assign({}, b, {
        statusText: b.fresh ? '新鲜' : '已过期',
        remainText: b.fresh ? storage.formatRemain(remain) : '点我复烤 🔥'
      });
    });

    // 新鲜的排前面，过期的排后面
    breads.sort(function (a, b) {
      if (a.fresh !== b.fresh) return a.fresh ? -1 : 1;
      return a.expireAt - b.expireAt;
    });

    const freshCount = list.filter(function (b) { return b.fresh; }).length;
    this.setData({
      breads: breads,
      freshCount: freshCount,
      expiredCount: list.length - freshCount,
      totalCount: list.length,
      medalCount: storage.getMedals()
    });
  },

  goAdd: function () {
    this.setData({ showReview: false });
    wx.navigateTo({ url: '/pages/add/add' });
  },

  goSandwich: function () {
    this.setData({ showReview: false });
    wx.navigateTo({ url: '/pages/sandwich/sandwich' });
  },

  // 加载宠物入口信息（含随时间衰减后的状态）
  loadPet: function () {
    const p = pet.getPet();
    this.setData({
      petEmoji: pet.emojiOf(p),
      petName: p.name,
      petLevel: p.level,
      petStage: pet.stageLabel(p),
      petStatusText: pet.statusText(p),
      petCookies: p.cookies
    });
  },

  // 进入宠物页
  goPet: function () {
    this.setData({ showReview: false });
    wx.navigateTo({ url: '/pages/pet/pet' });
  },

  // 点开面包：就地弹窗自动出题
  onTapBread: function (e) {
    const id = e.currentTarget.dataset.id;
    const b = this.data.breads.find(function (x) { return x.id === id; });
    if (!b) return;
    this.prepareReview(b);
  },

  prepareReview: function (b) {
    const self = this;
    this.setData({
      showReview: true,
      reviewBread: b,
      reviewWasExpired: !b.fresh,
      reviewDone: false,
      reviewWrong: false,
      reviewInput: ''
    });

    if (b.quiz && b.answer) {
      this.setData({ reviewQuestion: b.quiz, reviewExpected: b.answer, reviewLoading: false, reviewSource: 'self' });
      return;
    }

    this.setData({ reviewLoading: true });
    ai.generateQuiz({ name: b.name, content: b.content })
      .then(function (res) {
        self.setData({ reviewQuestion: res.question, reviewExpected: res.answer, reviewLoading: false, reviewSource: 'ai' });
      })
      .catch(function () {
        const t = randomTrivia();
        self.setData({ reviewQuestion: t.q, reviewExpected: t.a, reviewLoading: false, reviewSource: 'trivia' });
      });
  },

  regenerateReview: function () {
    const b = this.data.reviewBread;
    if (!b || this.data.reviewLoading || this.data.reviewDone) return;
    const self = this;
    this.setData({ reviewLoading: true, reviewWrong: false, reviewInput: '' });
    ai.generateQuiz({ name: b.name, content: b.content })
      .then(function (res) {
        self.setData({ reviewQuestion: res.question, reviewExpected: res.answer, reviewLoading: false, reviewSource: 'ai' });
      })
      .catch(function () {
        const t = randomTrivia();
        self.setData({ reviewQuestion: t.q, reviewExpected: t.a, reviewLoading: false, reviewSource: 'trivia' });
      });
  },

  onReviewInput: function (e) {
    this.setData({ reviewInput: e.detail.value, reviewWrong: false });
  },

  checkReview: function () {
    const user = (this.data.reviewInput || '').trim().toLowerCase();
    const ans = (this.data.reviewExpected || '').trim().toLowerCase();
    const b = this.data.reviewBread;
    if (!user) {
      wx.showToast({ title: '先写点答案吧', icon: 'none' });
      return;
    }
    const ok = user === ans || ans.indexOf(user) >= 0 || user.indexOf(ans) >= 0;
    if (!ok) {
      this.setData({ reviewWrong: true });
      return;
    }
    if (this.data.reviewWasExpired) {
      storage.reheatBread(b.id);
      const updated = storage.getBreads().find(function (x) { return x.id === b.id; }) || b;
      this.setData({
        reviewDone: true,
        reviewRemainText: storage.formatRemain(updated.expireAt - Date.now())
      });
      this.loadData();
    } else {
      this.setData({ reviewDone: true, reviewRemainText: '' });
    }
  },

  closeReview: function () {
    const wasDone = this.data.reviewDone;
    this.setData({ showReview: false });
    if (wasDone) this.autoOpenReview();
  },

  // 删除面包：先确认，避免误删
  deleteBread: function () {
    const b = this.data.reviewBread;
    if (!b) return;
    const self = this;
    wx.showModal({
      title: '删除面包',
      content: '确定把「' + b.name + '」从货架移除吗？',
      confirmText: '删除',
      confirmColor: '#e57373',
      success: function (res) {
        if (!res.confirm) return;
        storage.removeBread(b.id);
        self.closeReview();
        self.loadData();
        wx.showToast({ title: '已删除', icon: 'none' });
      }
    });
  },

  // 阻止冒泡，避免点到弹窗内容时关闭
  noop: function () {}
});
