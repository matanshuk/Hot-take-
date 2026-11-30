# Hot Take / שנוי במחלוקת

A party app that finds what you and your friends really disagree on. Hebrew and English.

## Deploy (Vercel)
1. Import this repository in Vercel (framework: Vite, defaults are fine).
2. In the project, open **Storage** and add **Upstash for Redis** (free). It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Redeploy. The app stores shared data through `api/db.js`.

## Develop
`npm install`, `npm run dev`. `npm run build` makes one self-contained `dist/index.html`.
