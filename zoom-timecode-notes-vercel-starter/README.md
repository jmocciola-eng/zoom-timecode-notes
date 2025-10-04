# Zoom Timecode Notes — Vercel Starter (30 fps)

Minimal Next.js app that runs inside **Zoom (Zoom Apps SDK)**, zeros a **30 fps SMPTE** timer on **Cloud Recording start**, and posts notes to **EditingTools Live Notes** via serverless API routes.

## Deploy fast (no coding)
1) Create a GitHub repo and upload these files.
2) On Vercel: Import the repo.
3) In Vercel → Settings → Environment Variables: add `EDITINGTOOLS_API_KEY` with your EditingTools account API key. Redeploy.
4) Your URL like `https://YOURAPP.vercel.app` is your frontend domain.
5) In Zoom Developer Portal → your Zoom App → Allow list, add:
   - YOURAPP.vercel.app
   - app.editingtools.io
   - api.editingtools.io
6) In a Zoom meeting, open the app from the Apps panel, then click **Record to the Cloud**.

## Local dev
```bash
npm i
npm run dev
```
