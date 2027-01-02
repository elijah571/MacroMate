import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const LIVE_API = 'https://macromate-lsko.onrender.com/api/v1';

/**
 * Adds a Content-Security-Policy to the built page. Login tokens live in browser
 * storage, so the page must never run a script that is not ours.
 */
function contentSecurityPolicy(apiUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${new URL(apiUrl).origin} https://api.cloudinary.com`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig(({ mode }) => {
  const apiUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || LIVE_API;
  return {
    plugins: [react(), contentSecurityPolicy(apiUrl)],
    define: { __API_URL__: JSON.stringify(apiUrl.replace(/\/+$/, '')) },
  };
});
