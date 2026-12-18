import { handleApiRequest } from '../../shared/router.ts';
import type { RuntimeEnv } from '../../shared/types.ts';

interface PagesFunctionContext {
  request: Request;
  env?: RuntimeEnv;
}

/**
 * Single Cloudflare Pages Functions catch-all handler for all /api/* routes.
 * Discovered automatically when deployed via `wrangler.toml` (pages_build_output_dir = "dist").
 */
export const onRequest = async (context: PagesFunctionContext): Promise<Response> => {
  return handleApiRequest(context.request, context.env);
};
