// Starts the social API double for local development and for the Playwright journeys of apps/web
// (SAE-08): `node packages/test-kit/scripts/social-api-double.ts`. Loopback only (127.0.0.1).
// Point apps/api at it with SOCIAL_YOUTUBE_MODE=live, YOUTUBE_API_BASE_URL=http://127.0.0.1:4012
// (development only), YOUTUBE_OAUTH_CLIENT_ID / YOUTUBE_OAUTH_CLIENT_SECRET set to the defaults of
// the double and a SOCIAL_TOKEN_ENCRYPTION_KEYS keyring of your own. Then `GET /_double/state`
// shows what it holds; `POST /_double/{seed,fault,reset}` drive it.
// SOCIAL_API_DOUBLE_PORT chooses another port (the Playwright journeys use their own).
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
} from "../src/social-api-double.ts";

const DEFAULT_PORT = 4012;

const port = Number(process.env.SOCIAL_API_DOUBLE_PORT ?? DEFAULT_PORT);
const double = await startSocialApiDouble({
  port,
  clientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  clientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
});
process.stdout.write(
  `Social API double on ${double.baseUrl} — state at ${double.baseUrl}/_double/state\n`,
);
