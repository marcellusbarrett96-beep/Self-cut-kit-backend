# Self Cut Barber Kit — Backend

Small proxy server that holds your real Gemini API key and forwards two
requests from the app: the face/head-shape scan, and the tailored style
suggestions. The app never talks to Gemini directly — it talks to this
server, and this server talks to Gemini.

## 1. Get a Gemini API key
1. Go to https://aistudio.google.com
2. Sign in → **Get API key** → **Create API key**
3. Copy it somewhere safe

## 2. Run it locally first (optional but recommended)
```
cd backend
npm install
cp .env.example .env
# paste your real key into .env
npm start
```
Visit `http://localhost:3000` — you should see "Self Cut Barber Kit backend
is running." If you see that, it works.

## 3. Deploy it for free (Render)
1. Push this `backend` folder to a GitHub repo (can be private)
2. Go to https://render.com → sign up/sign in
3. **New +** → **Web Service** → connect your GitHub repo
4. Settings:
   - **Root directory:** `backend` (if the repo has other stuff in it too)
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free
5. Under **Environment**, add:
   - `GEMINI_API_KEY` = your real key
6. Click **Create Web Service** — Render will build and deploy it
7. Once live, Render gives you a URL like:
   `https://self-cut-kit-backend.onrender.com`

That URL is what you'll paste into the app's `BACKEND_URL` constant.

**Free tier note:** Render's free tier sleeps after ~15 minutes of no
traffic and takes 30-60 seconds to wake back up on the next request. Fine
for testing; if that delay bothers real users later, a paid instance
($7/mo on Render) stays warm.

## 4. Point the app at your backend
In `self-cut-kit-app.html`, near the top of the `<script>`, set:
```js
const BACKEND_URL = "https://self-cut-kit-backend.onrender.com";
```
(replace with your actual Render URL)

## 5. Test end-to-end
Open the app on your phone (from the actual downloaded file, not just
Claude's preview) and try the head scan. It should now work standalone,
anywhere, no Claude.ai sandbox required.

## Costs to expect
- Render free tier: $0 (with the sleep/wake tradeoff above)
- Gemini 2.5 Flash API: roughly $0.005–0.01 per full user scan — genuinely
  small unless you're at real scale
- You only pay Google for API usage; there's no separate "backend fee"
  beyond whatever you choose for hosting
