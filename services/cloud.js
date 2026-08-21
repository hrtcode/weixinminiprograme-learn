// services/cloud.js
// 云开发统一初始化入口（幂等）。所有云调用前先 initCloud() 即可。
// 部署前：把 CLOUD_ENV 换成你的云开发环境 ID（微信开发者工具 -> 云开发 -> 环境 ID）。
const CLOUD_ENV = 'YOUR_CLOUD_ENV_ID';

let inited = false;

function initCloud() {
  if (inited) return true;
  try {
    if (typeof wx !== 'undefined' && wx.cloud) {
      wx.cloud.init({
        env: CLOUD_ENV,
        traceUser: true
      });
      inited = true;
      return true;
    }
  } catch (e) {
    inited = false;
  }
  return false;
}

// 是否已把占位环境 ID 换成真实值
function isConfigured() {
  return !!CLOUD_ENV && CLOUD_ENV !== 'YOUR_CLOUD_ENV_ID';
}

module.exports = {
  CLOUD_ENV: CLOUD_ENV,
  initCloud: initCloud,
  isConfigured: isConfigured
};
