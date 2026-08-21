// components/pet-island/pet-island.js
// 常驻右上角的「灵动岛」悬浮宠物：组件根节点直接 fixed，相对视口定位（不包 wrapper，绕开组件内 fixed 坑）
const pet = require('../../utils/pet.js');

Component({
  data: {
    emoji: '🐱',
    level: 1,
    hunger: 80,
    cookies: 0,
    speciesLabel: '',
    statusClass: '',
    expanded: false,
    topRpx: 130 // 默认顶部偏移；attached/show 时会按胶囊位置动态校准
  },

  methods: {
    // 放在微信胶囊按钮（···⊙）正下方，避免遮挡原生菜单
    placeBelowCapsule: function () {
      try {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.bottom) {
          // 胶囊底部 px → rpx（750rpx = 375px），再加 14rpx 间隙
          this.setData({ topRpx: Math.ceil(rect.bottom * 2) + 14 });
        }
      } catch (e) { /* 个别环境无此 API，用默认 topRpx 即可 */ }
    },

    refresh: function () {
      const p = pet.getPet();
      this.setData({
        emoji: pet.emojiOf(p),
        level: p.level,
        hunger: Math.round(p.hunger),
        cookies: p.cookies,
        speciesLabel: (pet.SPECIES[p.species] || {}).label || '',
        statusClass: pet.statusOf(p)
      });
    },

    onTap: function () {
      if (!this.data.expanded) {
        this.setData({ expanded: true });
        return;
      }
      wx.navigateTo({ url: '/pages/pet/pet' });
    }
  },

  pageLifetimes: {
    show: function () {
      this.placeBelowCapsule();
      this.refresh();
    }
  },

  lifetimes: {
    attached: function () {
      this.placeBelowCapsule();
      this.refresh();
      // 每分钟刷新一次饱食度，让岛上的状态随时间变化
      const self = this;
      this._timer = setInterval(function () { self.refresh(); }, 60000);
    },
    detached: function () {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
    }
  }
});
