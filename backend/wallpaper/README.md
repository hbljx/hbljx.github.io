# Wallpaper Proxy Worker

This Cloudflare Worker proxies dynamic random wallpapers (`/scenery` and `/beauty`) for the Liquid Glass desktop (`tabos-nav`) while keeping upstream API URLs completely hidden from page source, browser DevTools Network tab, and the public GitHub repository.

## Deploy

1. Sign in to Cloudflare Wrangler (first time only):
   ```powershell
   cd backend/wallpaper
   npx wrangler login
   ```
2. Upload secrets and deploy:
   - If `deploy.local.ps1` is present locally (gitignored), run:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\deploy.local.ps1
     ```
   - Or configure secrets manually:
     ```powershell
     npx wrangler secret put SCENERY_API_URL
     npx wrangler secret put BEAUTY_API_URL
     npx wrangler deploy
     ```
3. Copy the deployed Worker URL printed by Wrangler (for example `https://li-wallpaper-proxy.<subdomain>.workers.dev`) and set it in the root `home.config.js`:
   ```js
   wallpaper: { endpoint: 'https://li-wallpaper-proxy.<subdomain>.workers.dev', intervalMinutes: 10 },
   ```
4. Rebuild or push to GitHub Pages (`npm run build`).
