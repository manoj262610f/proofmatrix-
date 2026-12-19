import { handleApiRequest } from '../shared/router.ts';
import type { RuntimeEnv } from '../shared/types.ts';

interface AssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

export interface WorkerEnv extends RuntimeEnv {
  ASSETS: AssetsBinding;
}

/**
 * Cloudflare Worker entry point for ProofMatrix.
 * - Routes /api/* requests to the shared Web Fetch API router (no Express in Workers runtime).
 * - Serves static Vite build assets (./dist) and SPA fallbacks via the ASSETS binding.
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      try {
        return await handleApiRequest(request, env);
      } catch (err) {
        console.error('Worker API error:', err instanceof Error ? err.message : 'Unknown error');
        return new Response(
          JSON.stringify({ error: 'Internal server error', code: 'INTERNAL_ERROR' }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
              'Referrer-Policy': 'strict-origin-when-cross-origin',
            },
          }
        );
      }
    }

    if (!env?.ASSETS) {
      return new Response('Static assets binding (ASSETS) is not configured.', { status: 500 });
    }

    return env.ASSETS.fetch(request);
  },
};
