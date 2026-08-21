// pages/pet/pet.js
const pet = require('../../utils/pet.js');

Page({
  data: {
    name: '', emoji: '🐱', stage: '', statusText: '', statusClass: '',
    speciesKey: '', speciesLabel: '',
    hunger: 80, mood: 80, energy: 80, cookies: 0, level: 1, exp: 0,
    sleeping: false, canFeed: false, canGift: false, eventText: ''
  },

  onShow: function () { this.load(); },

  load: function () {
    const p = pet.getPet();
    this.setData({
      name: p.name,
      emoji: pet.emojiOf(p),
      stage: pet.stageLabel(p),
      statusText: pet.statusText(p),
      statusClass: pet.statusOf(p),
      hunger: Math.round(p.hunger),
      mood: Math.round(p.mood),
      energy: Math.round(p.energy),
      cookies: p.cookies,
      level: p.level,
      exp: p.exp,
      sleeping: p.sleeping,
      speciesKey: p.species,
      speciesLabel: (pet.SPECIES[p.species] || {}).label || '',
      canFeed: p.cookies >= 1,
      canGift: p.cookies >= 5
    });
  },

  refresh: function (p, evtText) {
    this.setData({
      name: p.name,
      emoji: pet.emojiOf(p),
      stage: pet.stageLabel(p),
      statusText: pet.statusText(p),
      statusClass: pet.statusOf(p),
      hunger: Math.round(p.hunger),
      mood: Math.round(p.mood),
      energy: Math.round(p.energy),
      cookies: p.cookies,
      level: p.level,
      exp: p.exp,
      sleeping: p.sleeping,
      speciesKey: p.species,
      speciesLabel: (pet.SPECIES[p.species] || {}).label || '',
      canFeed: p.cookies >= 1,
      canGift: p.cookies >= 5,
      eventText: evtText || ''
    });
  },

  doFeed: function () {
    const r = pet.feed();
    if (!r.ok) { wx.showToast({ title: '饼干不够，去降妖/烤面包赚', icon: 'none' }); return; }
    this.refresh(r.pet, '吃得好香～ 🍪');
  },
  doStroke: function () { this.refresh(pet.stroke(), '蹭蹭你，好舒服 😊'); },
  doPlay: function () {
    const r = pet.play();
    if (!r.ok) { wx.showToast({ title: '太累了，先睡会儿', icon: 'none' }); return; }
    this.refresh(r.pet, '玩得好开心！🎾');
  },
  doSleep: function () {
    const p = pet.setSleep(!this.data.sleeping);
    this.refresh(p, p.sleeping ? '晚安～ 😴' : '睡醒啦，精神多了！');
  },
  doBath: function () { this.refresh(pet.bath(), '洗白白，香喷喷 🛁'); },
  doWalk: function () {
    const r = pet.walk();
    if (!r.ok) { wx.showToast({ title: '太累了，先睡会儿', icon: 'none' }); return; }
    this.refresh(r.pet, r.event.text);
  },
  doTrain: function () {
    const r = pet.train();
    if (!r.ok) { wx.showToast({ title: '精力不足，先休息', icon: 'none' }); return; }
    this.refresh(r.pet, '又学到新本领！📚 +15经验');
  },
  doGift: function () {
    const r = pet.gift();
    if (!r.ok) { wx.showToast({ title: '礼物要5块饼干', icon: 'none' }); return; }
    this.refresh(r.pet, '收到礼物超开心！🎁');
  },
  rename: function () {
    const self = this;
    wx.showModal({
      title: '给宠物起名',
      editable: true,
      placeholderText: '输入名字',
      content: this.data.name,
      success: function (res) {
        if (res.confirm) self.refresh(pet.rename(res.content));
      }
    });
  },

  // 换宠物：弹出物种选择，切换外观但保留养成进度
  doSwitch: function () {
    const self = this;
    const list = pet.speciesList();
    wx.showActionSheet({
      itemList: list.map(function (x) { return x.label; }),
      success: function (res) {
        const sp = list[res.tapIndex].key;
        if (sp === self.data.speciesKey) {
          wx.showToast({ title: '已经是它啦～', icon: 'none' });
          return;
        }
        wx.showModal({
          title: '换宠物',
          content: '换成「' + list[res.tapIndex].label + '」？等级、饼干和养成进度都会保留哦～',
          confirmText: '换！',
          confirmColor: '#f0a868',
          success: function (m) {
            if (m.confirm) {
              const p = pet.switchSpecies(sp);
              self.refresh(p, '换了个新伙伴！🎉');
            }
          }
        });
      }
    });
  }
});
