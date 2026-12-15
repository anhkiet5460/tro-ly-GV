// ============================================================================
// UNIFIED AI CLIENT (Uses the single shared API Key from core/config.js)
// Supports Google Gemini (Text, JSON Schema, Vision, PDF), OpenAI, Custom
// ============================================================================

import { getConfig } from './config.js';

const apiCallTimestamps = [];
const usageListeners = new Set();

export function getApiUsageStats() {
  const now = Date.now();
  const lastMin = apiCallTimestamps.filter((t) => now - t <= 60_000).length;
  return {
    totalSession: apiCallTimestamps.length,
    lastMinute: lastMin,
    isNearLimit: lastMin >= 10
  };
}

export function subscribeApiUsage(fn) {
  usageListeners.add(fn);
  return () => usageListeners.delete(fn);
}

function recordApiCall() {
  apiCallTimestamps.push(Date.now());
  const stats = getApiUsageStats();
  usageListeners.forEach((fn) => {
    try { fn(stats); } catch (_) {}
  });
}

const LATEX_T_CMDS = /^(times|text|textbf|textit|texttt|to\b|top\b|tau\b|theta\b|tilde|triangle|tan\b)/;
const LATEX_N_CMDS = /^(neq\b|ne\b|notin\b|nabla\b|nu\b|newline\b|neg\b)/;
const LATEX_R_CMDS = /^(rightarrow\b|Rightarrow\b|right\b|rho\b|rfloor\b|rceil\b|rangle\b)/;

export function repairJsonString(input) {
  const s = String(input || '').trim();
  let out = '';
  let inString = false;
  const stack = [];

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!inString) {
      if (ch === '{') stack.push('OBJ_KEY');
      else if (ch === '}' || ch === ']') stack.pop();
      else if (ch === '[') stack.push('ARR_VAL');
      else if (ch === ':' && stack[stack.length - 1] === 'OBJ_KEY') stack[stack.length - 1] = 'OBJ_VAL';
      else if (ch === ',' && stack[stack.length - 1] === 'OBJ_VAL') stack[stack.length - 1] = 'OBJ_KEY';
      else if (ch === '"') inString = true;
      out += ch;
      continue;
    }

    if (ch === '"') {
      const restTrim = s.slice(i + 1).replace(/^[ \t\r\n]+/, '');
      const nextNonWs = restTrim[0];
      const ctx = stack[stack.length - 1];
      let isClosing = false;

      if (nextNonWs === undefined) {
        isClosing = true;
      } else if (ctx === 'OBJ_KEY') {
        isClosing = nextNonWs === ':';
      } else if (ctx === 'OBJ_VAL') {
        if (nextNonWs === '}') isClosing = /^\}\s*(?:[,}\]]|$)/.test(restTrim);
        else if (nextNonWs === ',') isClosing = /^,\s*(?:"[A-Za-z0-9_]{1,64}"\s*:|\})/.test(restTrim);
      } else if (ctx === 'ARR_VAL') {
        if (nextNonWs === ']') isClosing = /^\]\s*(?:[,}\]]|$)/.test(restTrim);
        else if (nextNonWs === ',') isClosing = /^,\s*(?:["{\[\-\d]|true\b|false\b|null\b|\])/.test(restTrim);
      }

      if (isClosing) {
        inString = false;
        out += '"';
      } else {
        out += '\\"';
      }
      continue;
    }

    if (ch === '\\') {
      const next = s[i + 1];
      if (next === undefined) { out += '\\\\'; continue; }
      if (next === '"' || next === '\\' || next === '/') { out += '\\' + next; i++; continue; }
      if (next === 'u') {
        const hex = s.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) { out += '\\u' + hex; i += 5; }
        else { out += '\\\\u'; i++; }
        continue;
      }
      const rest = s.slice(i + 1);
      if ((next === 'f' || next === 'b') && /^[fb][a-zA-Z]/.test(rest)) { out += '\\\\' + next; i++; continue; }
      if (next === 't' && LATEX_T_CMDS.test(rest)) { out += '\\\\t'; i++; continue; }
      if (next === 'n' && LATEX_N_CMDS.test(rest)) { out += '\\\\n'; i++; continue; }
      if (next === 'r' && LATEX_R_CMDS.test(rest)) { out += '\\\\r'; i++; continue; }
      if (next === 'n' || next === 'r' || next === 't' || next === 'b' || next === 'f') { out += '\\' + next; i++; continue; }

      out += '\\\\' + next;
      i++;
      continue;
    }

    const code = ch.charCodeAt(0);
    if (ch === '\n') out += '\\n';
    else if (ch === '\r') { if (s[i + 1] !== '\n') out += '\\r'; }
    else if (ch === '\t') out += '\\t';
    else if (code >= 0x20) out += ch;
  }

  let clean = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inStr) {
      clean += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; clean += ch; continue; }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j++;
      if (out[j] === '}' || out[j] === ']') continue;
    }
    clean += ch;
  }
  return clean;
}

export function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') throw new Error('Phản hồi từ AI trống.');
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?\s*```\s*$/i, '').trim();
  }

  try { return JSON.parse(cleaned); } catch (_) {}
  try { return JSON.parse(repairJsonString(cleaned)); } catch (_) {}

  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  if (firstObj !== -1 && lastObj > firstObj) {
    const sliced = cleaned.slice(firstObj, lastObj + 1);
    try { return JSON.parse(sliced); } catch (_) {}
    try { return JSON.parse(repairJsonString(sliced)); } catch (e2) {
      throw new Error(`Lỗi phân tích JSON từ AI (${e2.message}). Hãy thử lại.`);
    }
  }
  throw new Error('Phản hồi từ AI không chứa cấu trúc JSON hợp lệ. Hãy thử lại.');
}

export function extractCodeFromText(rawText) {
  const text = String(rawText || '').trim();
  const pyMatch = text.match(/```(?:python|py)?\s*\n([\s\S]*?)```/i);
  if (pyMatch && pyMatch[1]) return pyMatch[1].trim();
  return text.replace(/^```[\w-]*\s*/, '').replace(/\s*```$/, '').trim();
}

function formatApiError(status, bodyText, provider) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail = parsed?.error?.message || parsed?.message || '';
  } catch {
    detail = (bodyText || '').slice(0, 220);
  }
  if (status === 401 || status === 403) {
    return `API Key không hợp lệ (${status}). Vui lòng kiểm tra lại trong "Cấu hình API".`;
  }
  if (status === 404) {
    return `Không tìm thấy model (${status}). Kiểm tra tên Model trong "Cấu hình API".`;
  }
  if (status === 429) {
    return `Vượt giới hạn tốc độ API (429). Vui lòng đợi vài giây hoặc chọn gemini-2.5-flash-lite.`;
  }
  return `Lỗi kết nối ${provider.toUpperCase()} (${status}): ${detail || 'Không xác định'}`;
}

export async function callAI({
  settings = null,
  systemPrompt,
  userPrompt,
  mediaAttachment = null,
  mediaAttachments = [],
  expectJson = true,
  responseSchema = null,
  temperature = 0.25,
  thinkingBudget = 0,
  maxOutputTokens = 8192,
  signal = null
}) {
  const cfg = settings || getConfig();
  const provider = cfg?.provider || 'gemini';
  const apiKey = (cfg?.apiKey || '').trim();
  const model = (cfg?.model || '').trim();

  if (!apiKey) {
    throw new Error('Chưa cấu hình API Key. Hãy bấm "Cấu hình API" ở góc trên để nhập API Key dùng chung.');
  }
  if (!model) {
    throw new Error('Chưa chọn Model AI trong phần Cấu hình API.');
  }

  recordApiCall();

  const mediaList = [
    ...(Array.isArray(mediaAttachments) ? mediaAttachments : []),
    ...(mediaAttachment ? [mediaAttachment] : [])
  ].filter((m) => m?.base64Data);

  const invokeGemini = async (
    useSchema = true,
    useThinking = true,
    tokenLimit = maxOutputTokens,
    extraUserSuffix = '',
    tempOverride = null
  ) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const userParts = mediaList.map((m) => ({
      inlineData: { mimeType: m.mimeType, data: m.base64Data }
    }));
    userParts.push({ text: extraUserSuffix ? `${userPrompt}\n\n${extraUserSuffix}` : userPrompt });

    const generationConfig = {
      temperature: tempOverride !== null ? tempOverride : temperature,
      maxOutputTokens: tokenLimit,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      ...(expectJson && useSchema && responseSchema ? { responseSchema } : {})
    };

    if (useThinking && thinkingBudget !== null && /^gemini-2\.5-flash/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: userParts }],
        generationConfig
      }),
      signal
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 400 && useThinking && /thinking/i.test(errText)) {
        return invokeGemini(useSchema, false, tokenLimit, extraUserSuffix, tempOverride);
      }
      if (res.status === 400 && useSchema && responseSchema && /schema|response_schema/i.test(errText)) {
        return invokeGemini(false, useThinking, tokenLimit, extraUserSuffix, tempOverride);
      }
      const err = new Error(formatApiError(res.status, errText, 'gemini'));
      err.httpStatus = res.status;
      throw err;
    }

    const data = await res.json();
    const finishReason = data?.candidates?.[0]?.finishReason || '';
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');

    if (!text) {
      const emptyErr = new Error(
        finishReason === 'MAX_TOKENS'
          ? 'AI thiếu token đầu ra (MAX_TOKENS). Hãy thử lại.'
          : finishReason === 'RECITATION'
          ? 'AI kích hoạt bộ lọc chống sao chép (RECITATION). Hãy thêm ghi chú diễn đạt lại rồi thử lại.'
          : `AI không trả về nội dung (${finishReason || 'EMPTY'}).`
      );
      if (finishReason === 'MAX_TOKENS') emptyErr.isMaxTokens = true;
      if (finishReason === 'RECITATION') emptyErr.isRecitation = true;
      throw emptyErr;
    }

    if (!expectJson) return text;
    try {
      return extractJsonFromText(text);
    } catch (parseErr) {
      if (finishReason === 'MAX_TOKENS') {
        const tokErr = new Error('AI bị thiếu token làm cụt kết quả (MAX_TOKENS).');
        tokErr.isMaxTokens = true;
        throw tokErr;
      }
      throw parseErr;
    }
  };

  const invokeOpenAI = async () => {
    if (mediaList.some((m) => m.mimeType === 'application/pdf')) {
      throw new Error('Đọc trực tiếp tệp PDF chỉ hỗ trợ với Google Gemini API. Với OpenAI, hãy dùng ảnh hoặc .docx.');
    }
    const baseUrl =
      provider === 'custom'
        ? (cfg.customBaseUrl || '').replace(/\/+$/, '')
        : 'https://api.openai.com/v1';
    if (!baseUrl) throw new Error('Vui lòng nhập Endpoint Base URL.');
    const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
    const isReasoning = /^o[134]/i.test(model);

    const userContent = mediaList.length
      ? [
          { type: 'text', text: userPrompt },
          ...mediaList.map((m) => ({
            type: 'image_url',
            image_url: { url: `data:${m.mimeType};base64,${m.base64Data}` }
          }))
        ]
      : userPrompt;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ],
        ...(isReasoning ? {} : { temperature }),
        ...(expectJson && !isReasoning ? { response_format: { type: 'json_object' } } : {})
      }),
      signal
    });

    if (!res.ok) {
      const err = new Error(formatApiError(res.status, await res.text(), provider));
      err.httpStatus = res.status;
      throw err;
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('API không trả về nội dung.');
    return expectJson ? extractJsonFromText(text) : text;
  };

  try {
    return provider === 'gemini' ? await invokeGemini(true, true, maxOutputTokens) : await invokeOpenAI();
  } catch (err) {
    if (err.name === 'AbortError' || [401, 403, 404].includes(err.httpStatus)) throw err;
    if (err.isRecitation && provider === 'gemini') {
      return await invokeGemini(
        true,
        false,
        maxOutputTokens,
        '[LƯU Ý: Diễn đạt lại nội dung bằng lời văn tiếng Việt mới, giữ nguyên 100% ý nghĩa chuyên môn.]',
        0.65
      );
    }
    if (err.isMaxTokens && provider === 'gemini') {
      return await invokeGemini(true, false, Math.min(16384, maxOutputTokens * 2));
    }
    if (expectJson && /JSON/i.test(err.message)) {
      return provider === 'gemini'
        ? await invokeGemini(true, false, Math.min(16384, maxOutputTokens * 2))
        : await invokeOpenAI();
    }
    throw err;
  }
}

export async function testApiConnection(settings = null) {
  const res = await callAI({
    settings,
    systemPrompt: 'Chỉ trả về JSON {"ok": true, "msg": "pong"}',
    userPrompt: 'ping',
    expectJson: true,
    maxOutputTokens: 128
  });
  return Boolean(res);
}
