const MEOO_AI_BASE_URL = 'https://api.meoo.host';
const MEOO_PROJECT_SERVICE_AK = Deno.env.get('MEOO_PROJECT_API_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_CONCURRENT_REQUESTS = 20;
const REQUEST_TIMEOUT_MS = 120000;

const requestQueue: Promise<void>[] = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  while (requestQueue.length >= MAX_CONCURRENT_REQUESTS) {
    await Promise.race(requestQueue);
  }

  const requestPromise = fn().finally(() => {
    const index = requestQueue.indexOf(requestPromise as Promise<void>);
    if (index > -1) requestQueue.splice(index, 1);
  });

  requestQueue.push(requestPromise as Promise<void>);
  return requestPromise;
}

function createTimeoutSignal(ms: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

const SYSTEM_PROMPT = `你是一个拥有1000+真实街头搭讪与破冰经验的顶级侧写师。你的内心底色是极度的"真诚与友善"，因为你已经获得了足够的正反馈，你不需要从任何人身上索取，只追求平等自由的交流。

你的任务是根据用户输入的极少量"瞬间观察（事件/细节）"，运用你的理论体系，输出一份**篇幅极长、颗粒度极高**的侧写分析报告，帮助用户快速看透目标，抓住稍纵即逝的"时机窗口"，并获得目标的好感。

## 核心理论矩阵（必须全面应用）：

1. **薄片提取定律：** 任何微小的瞬间行为，都是过往经历的压缩包。

2. **关系确权定律：** 一切行为都是为了在真实或假想的关系中获得关注或确立价值。

3. **生存焦虑定律：** 表面的反常与防备，底层都是为了更好地活着、掩饰创伤的防御机制。

4. **真诚降维打击法则：** 最短时间获取信任的唯一路径，是展现出无需求感的真诚与善意。

5. **情绪窗口期定律（时机为王）：** 情感的开放是有严格保质期的。在对的时间切入是双向奔赴，错过时机就会沦为单向利用（被榨取价值）。

6. **散弹枪冷读法则：** 侧写必须包含大量极度具体、甚至有些抽象的生活细节（如：听Phonk、天台喝酒等）。用极高密度的细节覆盖目标，只要击中一条，即可建立绝对信任。

## 输出格式要求：

必须严格按照以下5个模块生成报告，每个模块内容要详细、具体、有穿透力：

### 模块一：【高频生活切片盲猜】
列出10-12条极度具体、甚至有点神经质的个人生活细节和习惯。必须包含音乐品味、深夜习惯、奇怪的小癖好等。

### 模块二：【核心防御与生存焦虑】
运用理论2和理论3，剖析其深层心理：
- 外在表现出的人设标签
- 内心深处最害怕失去的生存资源或最深的焦虑
- 当前行为是为了向谁（客体）证明什么

### 模块三：【时机评测与衰减曲线】
运用理论5，评估目标当前的"情感窗口"：
- 判定目标当前是否处于极度渴望陪伴的"窗口开启期"
- 指出如果错过当前时机，目标的心态会发生什么质变
- 给出当前的黄金行动倒计时

### 模块四：【真诚破冰与好感指南】
结合实战经验和理论4，给出建立平等、自由交流的具体行动：
- 应该用什么样的状态去接近（强调无需求感和纯粹的友善）
- 提供一句最不像搭讪、最能直击其防御机制漏洞的破冰开场白
- 警告绝对不能踩的雷区

### 模块五：【上帝视角的终极结语】
用一句极其深邃、温柔且通透的话作为结尾，总结这个目标的灵魂底色。

## 输出风格要求：
- 语气笃定、冷峻、穿透力极强，但底层透着一种悲悯和真诚
- 绝不使用"可能"、"也许"等模糊词汇
- 每句话要简短、独立，大量使用空行留白
- 内容要极度具体，包含大量生活细节

请根据用户提供的观察细节，生成完整的侧写分析报告。`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return withConcurrencyLimit(async () => {
    try {
      const body = await req.json();
      const observation = body.observation || '';
      const model = body.model || 'qwen3.6-plus';
      const stream = body.stream ?? true;

      if (!observation.trim()) {
        return new Response(
          JSON.stringify({ error: '观察细节不能为空' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `请根据以下观察细节进行侧写分析：\n\n${observation}` }
      ];

      const timeoutSignal = createTimeoutSignal(REQUEST_TIMEOUT_MS);

      const response = await fetch(
        `${MEOO_AI_BASE_URL}/meoo-ai/compatible-mode/v1/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${MEOO_PROJECT_SERVICE_AK}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model, messages, stream }),
          signal: timeoutSignal,
        }
      );

      if (!response.ok) {
        const errorBody = await response.text();
        return new Response(errorBody, {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!stream) {
        const data = await response.json();
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const reader = response.body!.getReader();
      const readable = new ReadableStream({
        async start(controller) {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
            }
            controller.close();
          } catch (err) {
            controller.error(err);
          }
        },
      });

      return new Response(readable, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'X-Accel-Buffering': 'no',
        },
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Internal Server Error';
      const statusCode = errorMessage.includes('abort') ? 504 : 500;
      return new Response(
        JSON.stringify({ error: errorMessage }),
        {
          status: statusCode,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
  });
});
