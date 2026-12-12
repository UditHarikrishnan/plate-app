// Plate AI scanner.
// The app sends a meal photo. This function asks Claude Haiku what it is
// and sends back a name, the foods it sees, calories and macros.
// The Anthropic key is stored as a Supabase secret, never in the app.

const MODEL = 'claude-haiku-5-5';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const PROMPT = `You estimate nutrition for a student food-tracking app in Ireland.
Look at the photo.
If there is no food or drink in it, reply with exactly: {"is_food": false}
Otherwise estimate everything visible as one serving, using typical Irish and UK portion sizes.
Reply with only this JSON and nothing else:
{"is_food": true, "name": "short meal name, at most 4 words", "items": ["up to 5 main foods"], "kcal": 0, "protein": 0, "carbs": 0, "fat": 0, "confidence": "low or medium or high"}
Use whole numbers. kcal is calories, the others are grams.`;

const num = (v: unknown, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'The scanner is not set up yet.' }, 500);

  let image = '';
  try {
    ({ image } = await req.json());
  } catch {
    return json({ error: 'Bad request' }, 400);
  }
  if (typeof image !== 'string' || image.length < 100) return json({ error: 'No photo received.' }, 400);
  if (image.length > 6_500_000) return json({ error: 'That photo is too large.' }, 413);

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 300,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    console.error('Anthropic error', res.status, JSON.stringify(data));
    return json({ error: 'The scanner is busy. Try again in a moment.' }, 502);
  }

  const text = (data.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return json({ error: 'Could not read that photo.' }, 422);

  let out: Record<string, unknown>;
  try {
    out = JSON.parse(match[0]);
  } catch {
    return json({ error: 'Could not read that photo.' }, 422);
  }

  if (out.is_food === false) return json({ is_food: false });

  return json({
    is_food: true,
    name: String(out.name || 'Meal').slice(0, 40),
    items: Array.isArray(out.items) ? out.items.slice(0, 5).map((i) => String(i).slice(0, 30)) : [],
    kcal: num(out.kcal, 5000),
    protein: num(out.protein, 300),
    carbs: num(out.carbs, 600),
    fat: num(out.fat, 300),
    confidence: ['low', 'medium', 'high'].includes(String(out.confidence)) ? out.confidence : 'medium',
  });
});
