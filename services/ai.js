// services/ai.js
// AI 出题：通过微信云开发云函数调用大模型生成复习题。
// 设计原则：
//   1) 密钥只放在云函数环境变量里，小程序端不持有任何密钥（安全 + 过审友好）。
//   2) 未配置云环境（如 touristappid 本地预览）时调用方应回退到本地随机题。
const cloud = require('./cloud.js');

// knowledge: { name, content }  返回 Promise<{ question, answer }>
function generateQuiz(knowledge) {
  return new Promise(function (resolve, reject) {
    if (!cloud.initCloud()) {
      return reject(new Error('cloud-not-available'));
    }
    wx.cloud.callFunction({
      name: 'aiQuiz',
      data: {
        name: (knowledge && knowledge.name) || '',
        content: (knowledge && knowledge.content) || '',
        // 随机种子：让每次生成的题目都有所不同（满足“随机”）
        seed: Math.floor(Math.random() * 100000)
      }
    }).then(function (res) {
      const result = (res && res.result) || {};
      if (result && result.question && result.answer) {
        resolve({ question: result.question, answer: result.answer });
      } else {
        reject(new Error(result.error || 'empty-result'));
      }
    }).catch(reject);
  });
}

module.exports = {
  initCloud: cloud.initCloud,
  generateQuiz: generateQuiz
};
