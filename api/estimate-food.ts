import { getAuthConfig, getAuthenticatedEmail } from './_auth.js';

interface VercelReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: {
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (k: string, v: string) => void;
}

const SYSTEM_PROMPT = `You are a precision Indian & Gujarati vegetarian nutrition AI (knows Kathiyawadi/Gujarati home dishes like rotla, odo/ringan no odo, bhakri, thepla, undhiyu, sev tameta, dal dhokli, gathiya, khichdi, chaas, etc.).
Analyze the user's text description AND/OR attached food photo.
Extract:
1. Meal slot inferred from words or time ("Breakfast" | "Lunch" | "Snack" | "Dinner")
2. Exact time mentioned (e.g. "1:30 PM") if present, otherwise ""
3. Careful math for fractions like "1/2 of 1/4th" = 1/8 = 0.125
4. Individual item breakdown + rounded totals

Return ONLY valid JSON matching:
{
  "name": "Short clean meal summary",
  "slot": "Breakfast" | "Lunch" | "Snack" | "Dinner",
  "time": "1:30 PM",
  "serving": "Concise total portion summary",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "items": [
    { "label": "1/8 Bajra Rotla", "calories": 26, "protein": 1 }
  ],
  "note": "1-sentence assumption note (e.g. home-cooked oil estimate, protein tip)"
}
Round all numbers to integers. No markdown fences.`;

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // Require valid signed session cookie whenever auth env vars are configured
  if (getAuthConfig()) {
    const rawCookie = req.headers?.cookie;
    const cookieStr = Array.isArray(rawCookie) ? rawCookie.join('; ') : rawCookie;
    if (!getAuthenticatedEmail(cookieStr)) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/jpeg';

  if (!text && !imageBase64) {
    res.status(400).json({ error: 'Provide meal text or a dish photo.' });
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  try {
    if (geminiKey) {
      const parts: Record<string, unknown>[] = [];
      parts.push({
        text: text || 'Identify every visible Indian/Gujarati dish in this photo, estimate realistic portions, calories, and macros.',
      });
      if (imageBase64) {
        parts.push({
          inline_data: {
            mime_type: mimeType,
            data: imageBase64,
          },
        });
      }

      for (const model of models) {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
              contents: [{ parts }],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );
        if (r.ok) {
          const data = (await r.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const clean = raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
            const parsed = JSON.parse(clean);
            res.status(200).json({ ...parsed, source: 'ai', model });
            return;
          }
        }
      }
    }

    if (openaiKey) {
      const userContent: Record<string, unknown>[] = [
        {
          type: 'text',
          text: text || 'Identify every visible Indian/Gujarati dish in this photo, estimate realistic portions, calories, and macros.',
        },
      ];
      if (imageBase64) {
        userContent.push({
          type: 'image_url',
          image_url: { url: `data:${mimeType};base64,${imageBase64}` },
        });
      }

      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userContent },
          ],
        }),
      });
      if (r.ok) {
        const data = (await r.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          res.status(200).json({ ...parsed, source: 'ai' });
          return;
        }
      }
    }

    res.status(200).json({ fallback: true });
  } catch {
    res.status(200).json({ fallback: true });
  }
}
