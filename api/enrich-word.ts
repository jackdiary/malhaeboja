import { existsSync, readFileSync } from 'node:fs';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const LOCAL_ENV_PATH = new URL('./_server.env', import.meta.url);
const DEFAULT_MODEL = 'gemini-2.5-flash';

type SupportedLanguage = 'french' | 'arabic';

interface HandlerRequest {
  method?: string;
  body?: {
    language?: unknown;
    term?: unknown;
  };
}

interface HandlerResponse {
  status: (code: number) => {
    json: (body: unknown) => void;
  };
}

interface ServerConfig {
  apiKey: string;
  model: string;
}

interface GeminiPayload {
  error?: {
    message?: string;
  };
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

type FailureCode =
  | 'quota_exceeded'
  | 'rate_limited'
  | 'service_unavailable'
  | 'provider_error';

const RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    translation: { type: 'string' },
    examples: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sentence: { type: 'string' },
          translation: { type: 'string' },
          tokens: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                gloss: { type: 'string' },
              },
              required: ['text', 'gloss'],
            },
          },
        },
        required: ['sentence', 'translation', 'tokens'],
      },
    },
    transliteration: { type: 'string' },
    notes: { type: 'string' },
  },
  required: [
    'translation',
    'examples',
    'transliteration',
    'notes',
  ],
  additionalProperties: false,
} as const;

function json(res: HandlerResponse, statusCode: number, body: unknown): void {
  res.status(statusCode).json(body);
}

function sanitizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isGeminiModel(value: string): boolean {
  return value.toLowerCase().startsWith('gemini');
}

function resolveModel(value: string): string {
  return isGeminiModel(value) ? value : DEFAULT_MODEL;
}

function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'french' || value === 'arabic';
}

function stripWrappingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

/**
 * 배포 스크립트가 `.env` 파일을 제외하므로, 서버 함수 전용 백업 파일을 함께 읽습니다.
 * Gemini 전환 중 변수명이 예전 이름으로 남아 있어도 키와 모델을 최대한 안전하게 복구합니다.
 */
function resolveServerConfig(): ServerConfig {
  const inlineApiKey =
    sanitizeText(process.env.GEMINI_API_KEY) ||
    sanitizeText(process.env.OPENAI_API_KEY);
  const inlineModel =
    sanitizeText(process.env.GEMINI_MODEL) ||
    sanitizeText(process.env.OPENAI_MODEL);

  if (inlineApiKey) {
    return {
      apiKey: inlineApiKey,
      model: resolveModel(inlineModel),
    };
  }

  if (!existsSync(LOCAL_ENV_PATH)) {
    return {
      apiKey: '',
      model: DEFAULT_MODEL,
    };
  }

  const fileContent = readFileSync(LOCAL_ENV_PATH, 'utf8');
  const entries = Object.fromEntries(
    fileContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const separatorIndex = line.indexOf('=');

        if (separatorIndex <= 0) {
          return ['', ''];
        }

        const key = line.slice(0, separatorIndex).trim();
        const value = stripWrappingQuotes(line.slice(separatorIndex + 1).trim());
        return [key, value];
      })
      .filter(([key]) => key.length > 0),
  );

  return {
    apiKey:
      sanitizeText(entries.GEMINI_API_KEY) ||
      sanitizeText(entries.OPENAI_API_KEY),
    model: resolveModel(
      sanitizeText(entries.GEMINI_MODEL) || sanitizeText(entries.OPENAI_MODEL),
    ),
  };
}

function extractTextPayload(payload: GeminiPayload): string | null {
  if (!Array.isArray(payload.candidates)) {
    return null;
  }

  for (const candidate of payload.candidates) {
    if (!Array.isArray(candidate.content?.parts)) {
      continue;
    }

    for (const part of candidate.content.parts) {
      if (typeof part.text === 'string') {
        return part.text;
      }
    }
  }

  return null;
}

function classifyFailure(
  statusCode: number,
  message: string | undefined,
): {
  code: FailureCode;
  userMessage: string;
} {
  const normalizedMessage = sanitizeText(message).toLowerCase();

  if (
    statusCode === 429 &&
    (normalizedMessage.includes('quota') ||
      normalizedMessage.includes('resource_exhausted'))
  ) {
    return {
      code: 'quota_exceeded',
      userMessage:
        '현재 Gemini API 사용 한도가 초과되었습니다. 결제 정보 또는 크레딧을 확인한 뒤 다시 시도하거나, 아래 수동 입력으로 저장해 주세요.',
    };
  }

  if (statusCode === 429) {
    return {
      code: 'rate_limited',
      userMessage:
        '요청이 너무 많아 잠시 제한되었습니다. 잠깐 후 다시 시도하거나, 아래 수동 입력으로 저장해 주세요.',
    };
  }

  if (statusCode >= 500) {
    return {
      code: 'service_unavailable',
      userMessage:
        'Gemini 응답 생성이 잠시 불안정합니다. 잠시 후 다시 시도하거나, 아래 수동 입력으로 저장해 주세요.',
    };
  }

  if (
    normalizedMessage.includes('api key not valid') ||
    normalizedMessage.includes('permission denied')
  ) {
    return {
      code: 'provider_error',
      userMessage:
        'Gemini API 키가 유효하지 않습니다. 키를 바꾼 뒤 다시 시도하거나, 아래 수동 입력으로 저장해 주세요.',
    };
  }

  return {
    code: 'provider_error',
    userMessage:
      '단어 정보를 자동 생성하지 못했습니다. 잠시 후 다시 시도하거나, 아래 수동 입력으로 저장해 주세요.',
  };
}

/**
 * 단어 하나만 입력해도 학습 카드가 바로 만들어지도록
 * 뜻, 서로 다른 예문 3개, 클릭용 토큰 묶음, 발음 표기, 암기 메모를 함께 생성합니다.
 */
function buildPrompt(language: SupportedLanguage, term: string): string {
  const languageLabel = language === 'french' ? 'French' : 'Arabic';
  const transliterationRule =
    language === 'arabic'
      ? 'Always fill transliteration with a concise romanized pronunciation.'
      : 'If transliteration is unnecessary, return an empty string.';

  return [
    `You are generating study metadata for a Korean learner studying ${languageLabel}.`,
    'Return natural, beginner-friendly learning material.',
    `The target term is: "${term}".`,
    'Rules:',
    '- translation: concise Korean meaning.',
    '- examples: return exactly 3 short natural sentences in the target language.',
    '- Each example sentence must contain the target term exactly as provided.',
    '- Make the 3 examples clearly different in situation and wording.',
    '- Each example item must include sentence and translation.',
    '- Each example item must include tokens for sentence-building practice.',
    '- tokens: split the sentence into clickable units in exact order.',
    '- Keep punctuation attached to the nearest word instead of making punctuation-only tokens.',
    '- For each token, gloss must be a short Korean 뜻 또는 기능 설명.',
    `- ${transliterationRule}`,
    '- notes: a short Korean memory tip or usage note. Keep it one sentence.',
    '- Do not invent multiple meanings. Prefer the most common practical meaning.',
  ].join('\n');
}

function validateRequest(req: HandlerRequest): {
  language: SupportedLanguage;
  term: string;
} | null {
  const language = req.body?.language;
  const term = sanitizeText(req.body?.term);

  if (!isSupportedLanguage(language) || !term) {
    return null;
  }

  return { language, term };
}

export default async function handler(req: HandlerRequest, res: HandlerResponse) {
  if (req.method !== 'POST') {
    json(res, 405, { error: 'POST 요청만 허용됩니다.' });
    return;
  }

  const payload = validateRequest(req);
  if (!payload) {
    json(res, 400, { error: '지원 언어와 단어를 올바르게 입력해 주세요.' });
    return;
  }

  const serverConfig = resolveServerConfig();
  if (!serverConfig.apiKey) {
    json(res, 500, {
      error:
        'GEMINI_API_KEY를 찾을 수 없습니다. 배포 전 .env와 api/_server.env를 함께 준비해 주세요.',
    });
    return;
  }

  try {
    const geminiResponse = await fetch(
      `${GEMINI_API_URL}/${serverConfig.model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': serverConfig.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: buildPrompt(payload.language, payload.term),
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseJsonSchema: RESPONSE_JSON_SCHEMA,
          },
        }),
      },
    );

    const responseBody = (await geminiResponse.json()) as GeminiPayload;

    if (!geminiResponse.ok) {
      const failure = classifyFailure(
        geminiResponse.status,
        responseBody.error?.message,
      );

      json(res, geminiResponse.status, {
        code: failure.code,
        error: failure.userMessage,
      });
      return;
    }

    const textPayload = extractTextPayload(responseBody);
    if (!textPayload) {
      json(res, 502, {
        error: 'Gemini 응답에서 단어 정보를 추출하지 못했습니다.',
      });
      return;
    }

    json(res, 200, JSON.parse(textPayload));
  } catch (error) {
    json(res, 500, {
      error:
        error instanceof Error
          ? error.message
          : '단어 정보를 자동 생성하는 중 알 수 없는 오류가 발생했습니다.',
    });
  }
}
