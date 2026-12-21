import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// When the real backend exists, requests to /api go to FastAPI (port 8000) if VITE_USE_MOCK=false.
// GitHub Pages serves the site under /frss-pakistan/ (set by the deploy workflow); locally it stays at /.
export default defineConfig({
  base: process.env.PAGES_BASE ?? "/",
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } } },
});
