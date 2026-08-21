// cloudfunctions/aiQuiz/index.js
// 云函数：根据知识点调用大模型出一道复习题。
// 密钥只放这里的环境变量（LLM_API_KEY 等），小程序端不持有任何密钥。
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { name, content, seed } = event;

  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL || 'gpt-3.5-turbo';

  if (!apiKey) {
    return { error: 'missing-api-key', message: '请在云函数环境变量中配置 LLM_API_KEY' };
  }

  const knowledge = `知识点名称：${name || '（未命名）'}\n知识点内容：${content || '（无补充内容）'}`;
  const system = '你是一个帮助学生复习的“出题助手”。请根据给定的知识点，出一道能检验学生是否真正掌握的题目（选择/简答/计算均可）。要求：题目紧扣该知识点、表述清晰、有且只有一个明确答案；尽量结合生活或例题。只输出 JSON。';
  const user = `请围绕下面这个知识点出一道题。\n${knowledge}\n随机种子：${seed || 0}（请据此让题目有所变化）。\n严格按以下 JSON 格式返回，不要有任何额外文字：\n{"question":"题目内容","answer":"标准答案（简洁）"}`;

  try {
    const resp = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({
        model: model,
        temperature: 0.9,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      })
    });
    const data = await resp.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!text) return { error: 'no-content', raw: data };

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      // 模型可能用 ```json 包裹，尝试抽取花括号内容
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) return { error: 'parse-failed', raw: text };
      parsed = JSON.parse(m[0]);
    }
    if (!parsed.question || !parsed.answer) return { error: 'incomplete', raw: parsed };
    return { question: String(parsed.question).trim(), answer: String(parsed.answer).trim() };
  } catch (err) {
    return { error: 'fetch-failed', message: String((err && err.message) || err) };
  }
};
