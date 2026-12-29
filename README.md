# Supply Chain Sentinel — Frontend (Vercel Ready)

React + Vite + Tailwind dashboard with bright cursor-reactive Minecraft Craft & Neon themes.

## Deploy to Vercel

1. Push this folder (`supply-chain-sentinel-frontend`) to its own GitHub repository.
2. In Vercel, click **Add New -> Project** and import the repository:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_URL`: your deployed Render backend URL (for example `https://supply-chain-sentinel-backend.onrender.com`, without a trailing slash)
4. Deploy! (Guest / offline demo mode also works immediately even without a backend.)

## Run Locally

```bash
npm install
npm run dev
```
