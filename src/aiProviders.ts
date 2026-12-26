import { AIProviderPreset, AISettings, PageRecord } from './storage';

export const WORLD_LANGUAGES: string[] = [
  'English',
  'Sinhala (සිංහල)',
  'Tamil (தமிழ்)',
  'Hindi (हिन्दी)',
  'Arabic (العربية)',
  'Bengali (বাংলা)',
  'Chinese - Simplified (简体中文)',
  'Chinese - Traditional (繁體中文)',
  'Japanese (日本語)',
  'Korean (한국어)',
  'French (Français)',
  'German (Deutsch)',
  'Spanish (Español)',
  'Portuguese (Português)',
  'Russian (Русский)',
  'Italian (Italiano)',
  'Dutch (Nederlands)',
  'Turkish (Türkçe)',
  'Urdu (اردو)',
  'Persian / Farsi (فارسی)',
  'Thai (ไทย)',
  'Vietnamese (Tiếng Việt)',
  'Indonesian (Bahasa Indonesia)',
  'Malay (Bahasa Melayu)',
  'Filipino / Tagalog',
  'Burmese (မြန်မာ)',
  'Khmer (ខ្មែរ)',
  'Nepali (नेपाली)',
  'Punjabi (ਪੰਜਾਬੀ)',
  'Marathi (मराठी)',
  'Telugu (తెలుగు)',
  'Malayalam (മലയാളം)',
  'Kannada (ಕನ್ನಡ)',
  'Gujarati (ગુજરાતી)',
  'Hebrew (עברית)',
  'Greek (Ελληνικά)',
  'Polish (Polski)',
  'Ukrainian (Українська)',
  'Czech (Čeština)',
  'Romanian (Română)',
  'Hungarian (Magyar)',
  'Swedish (Svenska)',
  'Norwegian (Norsk)',
  'Danish (Dansk)',
  'Finnish (Suomi)',
  'Swahili (Kiswahili)',
  'Amharic (አማርኛ)',
  'Hausa',
  'Yoruba',
  'Zulu'
];

export const AI_PROVIDERS: AIProviderPreset[] = [
  {
    id: 'gemini',
    name: 'Google Gemini (Free Tier / Paid)',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-3.5-flash-lite',
    suggestedModels: [
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemma-4-31b-it',
      'gemma-4-26b-a4b-it'
    ],
    supportsVision: true,
    requiresKey: true,
    notes: 'Supports Direct Full PDF upload (<18MB), Images, and all languages.'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free & Paid Models)',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemma-4-31b-it:free',
    suggestedModels: [
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'openrouter/free'
    ],
    supportsVision: true,
    requiresKey: true,
    notes: 'Access many free & paid models without a card.'
  },
  {
    id: 'groq',
    name: 'Groq (Ultra Fast Free Tier)',
    protocol: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'qwen/qwen3.8-27b',
    suggestedModels: ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
    supportsVision: true,
    requiresKey: true,
    notes: 'Extremely fast inference with free tier.'
  },
  {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    supportsVision: true,
    requiresKey: true,
    notes: 'Requires an OpenAI API key.'
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-haiku-4-5',
    suggestedModels: ['claude-haiku-4-5', 'claude-sonnet-4-5'],
    supportsVision: true,
    requiresKey: true,
    notes: 'Requires an Anthropic API key.'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Strong multilingual text reasoning.'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'pixtral-12b-latest'],
    supportsVision: true,
    requiresKey: true,
    notes: 'Mistral cloud API.'
  },
  {
    id: 'xai',
    name: 'xAI (Grok)',
    protocol: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    defaultModel: 'grok-3-mini',
    suggestedModels: ['grok-3-mini', 'grok-2-vision-1212'],
    supportsVision: true,
    requiresKey: true,
    notes: 'xAI Grok API.'
  },
  {
    id: 'together',
    name: 'Together AI',
    protocol: 'openai',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    suggestedModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Open-source cloud inference.'
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    protocol: 'openai',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    suggestedModels: ['accounts/fireworks/models/llama-v3p3-70b-instruct'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Fast open-source inference.'
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    protocol: 'openai',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModel: 'llama-3.3-70b',
    suggestedModels: ['llama-3.3-70b'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Ultra-fast Cerebras inference.'
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    protocol: 'openai',
    baseUrl: 'https://api.perplexity.ai',
    defaultModel: 'sonar',
    suggestedModels: ['sonar', 'sonar-pro'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Perplexity API.'
  },
  {
    id: 'cohere',
    name: 'Cohere',
    protocol: 'openai',
    baseUrl: 'https://api.cohere.com/compatibility/v1',
    defaultModel: 'command-a-03-2025',
    suggestedModels: ['command-a-03-2025'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Strong multilingual enterprise models.'
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Router',
    protocol: 'openai',
    baseUrl: 'https://router.huggingface.co/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    suggestedModels: ['Qwen/Qwen2.5-72B-Instruct'],
    supportsVision: false,
    requiresKey: true,
    notes: 'Requires a Hugging Face access token.'
  },
  {
    id: 'ollama',
    name: 'Ollama (Local Server)',
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    suggestedModels: ['qwen2.5:7b', 'gemma3:4b', 'llama3.2'],
    supportsVision: true,
    requiresKey: false,
    notes: 'Connect to a local Ollama server (no API key needed).'
  },
  {
    id: 'custom',
    name: 'Custom / Future AI API (Type Your Own)',
    protocol: 'openai',
    baseUrl: 'https://api.example.com/v1',
    defaultModel: 'future-model-v1',
    suggestedModels: [],
    supportsVision: true,
    requiresKey: true,
    notes: 'Type any future Base URL, Protocol, Header, and Model Name.'
  }
];

const SETTINGS_KEY = 'ai_pdf_scanner_settings_en_v1';

export function getDefaultSettings(): AISettings {
  const preset = AI_PROVIDERS[0];
  return {
    providerId: preset.id,
    protocol: preset.protocol,
    baseUrl: preset.baseUrl,
    model: preset.defaultModel,
    apiKey: '',
    customHeaderName: '',
    customHeaderPrefix: 'Bearer ',
    pdfLanguage: 'Auto-Detect',
    chatLanguage: 'Same as Question (Auto)'
  };
}

export function loadSettings(): AISettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultSettings();
    return { ...getDefaultSettings(), ...JSON.parse(raw) };
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(settings: AISettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function arrayBufferToBase64(buffer: ArrayBuffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result);
      resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer], { type: 'application/pdf' }));
  });
}

interface InlinePayload {
  mimeType: string;
  base64: string;
}

async function sendRequestOnce(
  settings: AISettings,
  systemPrompt: string,
  userText: string,
  imageDataUrl?: string,
  inlineFile?: InlinePayload
): Promise<{ status: number; text?: string; errorMsg?: string }> {
  const cleanBase = settings.baseUrl.replace(/\/+$/, '');
  const preset = AI_PROVIDERS.find((p) => p.id === settings.providerId);
  const needsKey = preset ? preset.requiresKey : true;

  if (needsKey && !settings.apiKey.trim()) {
    return { status: 400, errorMsg: 'Please enter your API key in Settings first.' };
  }

  if (settings.protocol === 'gemini') {
    const url = `${cleanBase}/models/${encodeURIComponent(settings.model)}:generateContent`;
    const parts: Array<Record<string, unknown>> = [{ text: `${systemPrompt}\n\n${userText}` }];
    if (imageDataUrl) {
      const m = imageDataUrl.match(/^data:(.+?);base64,(.+)$/);
      if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
    }
    if (inlineFile) {
      parts.push({ inline_data: { mime_type: inlineFile.mimeType, data: inlineFile.base64 } });
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': settings.apiKey.trim()
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0 }
      })
    });
    const data = await res.json();
    if (!res.ok) return { status: res.status, errorMsg: data?.error?.message || `HTTP ${res.status}` };
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { status: 500, errorMsg: 'AI returned an empty response.' };
    return { status: 200, text };
  }

  if (settings.protocol === 'anthropic') {
    const url = `${cleanBase}/messages`;
    const content: Array<Record<string, unknown>> = [];
    if (imageDataUrl) {
      const m = imageDataUrl.match(/^data:(.+?);base64,(.+)$/);
      if (m) content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
    }
    content.push({ type: 'text', text: userText });

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: settings.model,
        max_tokens: 1800,
        temperature: 0,
        system: systemPrompt,
        messages: [{ role: 'user', content }]
      })
    });
    const data = await res.json();
    if (!res.ok) return { status: res.status, errorMsg: data?.error?.message || `HTTP ${res.status}` };
    const text = data?.content?.[0]?.text;
    if (!text) return { status: 500, errorMsg: 'AI returned an empty response.' };
    return { status: 200, text };
  }

  const url = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (settings.apiKey.trim()) {
    const hName = settings.customHeaderName?.trim() || 'Authorization';
    const prefix = settings.customHeaderName?.trim() ? settings.customHeaderPrefix ?? '' : 'Bearer ';
    headers[hName] = `${prefix}${settings.apiKey.trim()}`;
  }
  if (settings.providerId === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'AI PDF & Photo Scanner';
  }

  const userContent = imageDataUrl
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: imageDataUrl } }
      ]
    : userText;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.model,
      temperature: 0,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    })
  });
  const data = await res.json();
  if (!res.ok) return { status: res.status, errorMsg: data?.error?.message || `HTTP ${res.status}` };
  const text = data?.choices?.[0]?.message?.content;
  if (!text) return { status: 500, errorMsg: 'AI returned an empty response.' };
  return { status: 200, text };
}

async function sendWithRetry(
  settings: AISettings,
  systemPrompt: string,
  userText: string,
  imageDataUrl?: string,
  inlineFile?: InlinePayload
): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await sendRequestOnce(settings, systemPrompt, userText, imageDataUrl, inlineFile);
    if (res.status === 200 && res.text !== undefined) return res.text;
    if ((res.status === 429 || res.status === 503) && attempt < 2) {
      await sleep(3000 * (attempt + 1));
      continue;
    }
    throw new Error(res.errorMsg || 'API request failed.');
  }
  throw new Error('Rate limit or server busy. Please wait a moment and try again.');
}

export async function testAIConnection(settings: AISettings): Promise<string> {
  return sendWithRetry(settings, 'Reply with "OK - Connected!"', 'Say hello in 3 words.');
}

export async function callAIVisionOCR(settings: AISettings, imageDataUrl: string): Promise<string> {
  const langHint =
    settings.pdfLanguage && settings.pdfLanguage !== 'Auto-Detect'
      ? `The document text is primarily in ${settings.pdfLanguage}. `
      : '';
  return sendWithRetry(
    settings,
    `You are a universal multilingual OCR engine. ${langHint}Transcribe ALL visible text in this image verbatim in its original language and script. Do NOT translate, summarize, or invent anything.`,
    'Extract all visible text from this page word-for-word in its original script.',
    imageDataUrl
  );
}

function buildStrictRulesPrompt(settings: AISettings): string {
  const pdfLangRule =
    settings.pdfLanguage && settings.pdfLanguage !== 'Auto-Detect'
      ? `The document content is primarily in ${settings.pdfLanguage}.`
      : 'The document content may be in any language.';

  const chatLangRule =
    settings.chatLanguage && settings.chatLanguage !== 'Same as Question (Auto)'
      ? `You MUST write the "summary" field in ${settings.chatLanguage}.`
      : 'Write the "summary" field in the SAME language as the user question.';

  return `You are a strictly factual, multilingual document verification assistant.
STRICT RULES:
1. Read ONLY the provided document. NEVER guess, extrapolate, or use outside knowledge.
2. ${pdfLangRule}
3. ${chatLangRule}
4. If the requested topic/information is NOT explicitly present in the document, return ONLY:
   {"found": false, "summary": "Not found in the checked PDF pages.", "matches": []}
   (Translate that "summary" message into the required reply language from Rule 3.)
5. If it IS found, return ONLY valid JSON:
   {
     "found": true,
     "summary": "A brief, accurate explanation in the required reply language from Rule 3, based strictly on the document.",
     "matches": [
       { "page": 12, "exactQuote": "verbatim substring copied character-for-character from that exact PDF page" }
     ]
   }
6. CRITICAL: Every "exactQuote" MUST be copied verbatim in the ORIGINAL language/script of the PDF page (DO NOT translate "exactQuote"), and "page" MUST be the exact 1-based page number.`;
}

export async function callAIStrictSearch(
  settings: AISettings,
  question: string,
  candidatePages: PageRecord[]
): Promise<string> {
  const pagesBlock = candidatePages
    .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}\n[/PAGE ${p.pageNumber}]`)
    .join('\n\n');

  return sendWithRetry(
    settings,
    buildStrictRulesPrompt(settings),
    `USER QUESTION:\n${question}\n\nDOCUMENT EXCERPTS:\n${pagesBlock}`
  );
}

export async function callGeminiDirectPdfSearch(
  settings: AISettings,
  question: string,
  pdfBytes: ArrayBuffer
): Promise<string> {
  if (settings.protocol !== 'gemini') {
    throw new Error(
      'Direct Full PDF upload is supported on Google Gemini. Select Google Gemini in Settings, or use "Auto-Scan ALL Pages" mode.'
    );
  }
  if (pdfBytes.byteLength > 18 * 1024 * 1024) {
    throw new Error(
      'This PDF is over 18 MB for direct upload. Please use "Auto-Scan ALL Pages" mode instead.'
    );
  }

  const base64 = await arrayBufferToBase64(pdfBytes);
  return sendWithRetry(
    settings,
    buildStrictRulesPrompt(settings),
    `USER QUESTION:\n${question}\n\nInspect the attached entire PDF carefully and return exact 1-based page numbers and verbatim quotes.`,
    undefined,
    { mimeType: 'application/pdf', base64 }
  );
}
