// pages/calendar/calendar.js
const storage = require('../../utils/storage.js');

function fmt(d) {
  const m = ('0' + (d.getMonth() + 1)).slice(-2);
  const day = ('0' + d.getDate()).slice(-2);
  return d.getFullYear() + '-' + m + '-' + day;
}

Page({
  data: {
    year: 0,
    month: 0,
    days: [],          // [{day, key, count, isToday}] 或 null（空白格）
    selected: null,    // 选中的日期 key
    selectedList: []   // 选中日期到期的面包
  },

  onShow: function () {
    const now = new Date();
    this.setData({ year: now.getFullYear(), month: now.getMonth() + 1 });
    this.build();
  },

  build: function () {
    const year = this.data.year;
    const month = this.data.month;
    const breads = storage.getBreads();

    // 到期映射：日期 -> 面包数组
    const dueMap = {};
    breads.forEach(function (b) {
      const key = fmt(new Date(b.expireAt));
      if (!dueMap[key]) dueMap[key] = [];
      dueMap[key].push(b);
    });

    const first = new Date(year, month - 1, 1);
    const startWeekday = first.getDay(); // 0=周日
    const daysInMonth = new Date(year, month, 0).getDate();
    const todayKey = fmt(new Date());

    const days = [];
    for (let i = 0; i < startWeekday; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const key = fmt(new Date(year, month - 1, d));
      days.push({
        day: d,
        key: key,
        count: (dueMap[key] || []).length,
        isToday: key === todayKey
      });
    }

    this.setData({ days: days, dueMap: dueMap, selected: null, selectedList: [] });
  },

  prevMonth: function () {
    let m = this.data.month - 1;
    let y = this.data.year;
    if (m < 1) { m = 12; y -= 1; }
    this.setData({ year: y, month: m });
    this.build();
  },

  nextMonth: function () {
    let m = this.data.month + 1;
    let y = this.data.year;
    if (m > 12) { m = 1; y += 1; }
    this.setData({ year: y, month: m });
    this.build();
  },

  pickDay: function (e) {
    const key = e.currentTarget.dataset.key;
    const list = (this.data.dueMap[key] || []).map(function (b) {
      const fresh = !!b.expireAt && b.expireAt > Date.now();
      return { id: b.id, name: b.name, emoji: b.emoji, fresh: fresh };
    });
    this.setData({ selected: key, selectedList: list });
  }
});
