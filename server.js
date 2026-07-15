require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(express.json({ limit: '10mb' })); // photos as base64 need headroom

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

if (!GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY — set it in your .env file (see .env.example).');
}

async function callGemini({ systemPrompt, userText, image }) {
  const parts = [{ text: userText }];
  if (image) {
    parts.unshift({
      inline_data: { mime_type: image.mediaType, data: image.base64 }
    });
  }

  const body = {
    contents: [{ parts }],
    generationConfig: { responseMimeType: 'application/json' }
  };
  if (systemPrompt) {
    body.system_instruction = { parts: [{ text: systemPrompt }] };
  }

  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': GEMINI_API_KEY
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

// ---- Face / head shape scan ----
app.post('/api/face-shape', async (req, res) => {
  try {
    const { image, mediaType } = req.body;
    if (!image) return res.status(400).json({ error: true, message: 'No image provided.' });

    const systemPrompt = `You are a barber's face/head-shape classifier. First
check whether the photo is usable: face mostly fills frame, forehead-to-chin
and both ears roughly visible, lighting even enough to see jaw/cheek edges,
not badly blurred. If NOT usable, return ONLY:
{ "error": true, "reason": "too_dark"|"too_far"|"too_close"|"face_not_visible"|"blurry",
  "message": string }
where "message" is a short, specific, friendly instruction (e.g. "Too dark to
see your jawline — move somewhere brighter." or "Move back a bit so your
whole head fits in frame.").
If usable, return ONLY:
{ "shape": string, "note": string }
"shape" must be one of: Oval, Round, Square, Heart, Diamond, Oblong, or a
hyphenated blend (e.g. "Square-Round"). "note" is one sentence on the key
measurement that drove the call. Return ONLY valid JSON, no preamble, no
markdown fences, in either case.`;

    const result = await callGemini({
      systemPrompt,
      userText: 'Assess and classify this face/head shape.',
      image: { base64: image, mediaType: mediaType || 'image/jpeg' }
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: true, message: 'Scanner is temporarily unavailable.' });
  }
});

// ---- Tailored hair/beard style suggestions ----
app.post('/api/tailored-styles', async (req, res) => {
  try {
    const { texture, textureNote, grade, gradeDesc, faceShape, porosityLabel, porosityDesc } = req.body;

    const systemPrompt = `You are a barber styling consultant. Return ONLY valid
JSON, no preamble, no markdown fences.
Rules:
- Every style name must be a REAL, specific barbershop term (e.g. "taper fade
  with twist-out top", "skin fade into box pattern") — never vague.
- Every suggestion must be achievable on the stated curl pattern and grade.
- Tie each suggestion to texture/grade reasoning ${faceShape ? "AND face/head shape reasoning" : ""} in one sentence.
- If porosity is provided, you may add ONE brief product/moisture note (not a
  cut suggestion) only if it materially affects how the style holds up.
- Include 2-3 hair styles, 2 beard styles, and 1 style to avoid with a
  texture-specific reason.
- Reference tutorial categories where possible: skin fade, taper fade, temple
  fade, burst fade, twist-out, wash-and-go, box pattern, waves.
Return this exact JSON shape:
{ "hair": [{ "name": string, "reason": string, "tutorialTag": string }],
  "beard": [{ "name": string, "reason": string, "tutorialTag": string }],
  "avoid": { "name": string, "reason": string } }`;

    const userText = `Texture: ${texture} — ${textureNote}
${gradeDesc ? `Grade: ${grade} — ${gradeDesc}` : "No specific grade selected — base suggestions on texture type only."}
${faceShape ? `Face/head shape: ${faceShape}` : "No face/head shape scan available — base suggestions on texture only."}
${porosityLabel ? `Porosity: ${porosityLabel} — ${porosityDesc}` : "No porosity info available."}`;

    const result = await callGemini({ systemPrompt, userText });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: true, message: 'Style matcher is temporarily unavailable.' });
  }
});

app.get('/', (req, res) => {
  res.send('Self Cut Barber Kit backend is running.');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend listening on port ${PORT}`));
