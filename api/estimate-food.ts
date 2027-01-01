interface VercelReq {
  method?: string;
  body?: { text?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (k: string, v: string) => void;
}

const SYSTEM_PROMPT = `You are a precision Indian & Gujarati vegetarian nutrition estimator.
Given a user's plain-text meal description (English, Hinglish, or Gujarati), return ONLY valid JSON matching:
{
  "name": "Short clean meal title",
  "serving": "Concise portion summary",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "note": "Brief 1-sentence assumption note (e.g. toned milk, light ghee)"
}
Be realistic for Indian home-cooked portions (ghee, oil vaghar, bhakri, roti, dal, paneer, soya, chaas, gathiya).
Round all numbers to integers. No markdown fences, just raw JSON.`;

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 300) {
    res.status(400).json({ error: 'Please enter a short meal description (1–300 chars).' });
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  try {
    if (geminiKey) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ parts: [{ text }] }],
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
          const parsed = JSON.parse(raw);
          res.status(200).json({ ...parsed, source: 'ai' });
          return;
        }
      }
    }

    if (openaiKey) {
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
            { role: 'user', content: text },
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
