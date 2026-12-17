// OAuth 2.0 callback endpoint for official creator social connections (docs/social-apis/02 §4.2,
// 03 RG-SA06, SAB-06). Never cached, Node.js runtime, calls apps/api through the internal relay.
import { relay } from "@influx/web-platform/relay";
import { handleSocialOAuthCallback } from "@/server/social-oauth-callback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: Request,
  context: { params: Promise<{ network: string }> },
): Promise<Response> {
  const { network } = await context.params;
  return handleSocialOAuthCallback(request, { network, relay });
}
