# Blackmind — AI Course Creator

Blackmind is an AI-powered online course creation platform with a modern
interface, built with React 19, TypeScript and Vite. It uses the Google
Gemini API to generate course content, supports French/English, and includes
a marketplace, workspaces, progress tracking and a live AI assistant.

## Run Locally

**Prerequisites:** Node.js 18+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env.local` file (see `.env.example`) and set your keys. One for text, one
   for images; the same Gemini key can serve for both:
   ```bash
   GEMINI_TEXT_KEY=
   GEMINI_IMAGE_KEY=
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
   The app runs at http://localhost:3000

## Build

```bash
npm run build     # outputs static site to ./dist
npm run preview   # preview the production build locally
```

## Deploy to Vercel

The app is a static Vite SPA using `HashRouter`, so no server-side rewrites
are required.

1. Import the repository into Vercel. The Vite framework preset is detected
   automatically:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. Under **Project Settings → Environment Variables**, add:
   - `GEMINI_TEXT_KEY` = the Gemini key that writes
   - pictures, in this order of preference:
     - `GEMINI_IMAGE_KEY` = the Gemini key that draws (billing required by Google)
     - `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` = FLUX.2 on Cloudflare
       Workers AI, a free allowance every day, no billing
     - `POLLINATIONS_API_KEY` with credit
     - none of them: a free service gives one picture every 45 seconds
3. Deploy.

> The keys are read by the server functions in `api/` and never reach the
> browser. Set a spending limit on any key that has billing enabled.

## Cover photographs

The photos in `public/covers` come from Unsplash and are used under the
[Unsplash licence](https://unsplash.com/license) (free use, no attribution required).
