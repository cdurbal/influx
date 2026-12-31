// The fixed addresses of the official YouTube connection (docs/social-apis/06 §1.2, §5.3; D127; archives/jalons/sae, line 04):
// the two read-only scopes the page tells before the departure, and the three mentions that go with the consent. Literal
// URLs live in src/config/ only (G2); the screen and its view import them from here. Constants, never read from the
// environment, never sent anywhere: the scopes are compared with what the API asks, the links are opened by the creator.

/** The two scopes the connector may ask, in the order the page reads them. */
export const YOUTUBE_SCOPES = {
  channel: "https://www.googleapis.com/auth/youtube.readonly",
  analytics: "https://www.googleapis.com/auth/yt-analytics.readonly",
} as const;

/** The mentions of 06 §5.3: the terms of YouTube, the privacy policy of Google, the permissions of the Google account. */
export const YOUTUBE_LEGAL_LINKS = {
  terms: "https://www.youtube.com/t/terms",
  privacy: "https://policies.google.com/privacy",
  perms: "https://security.google.com/settings/security/permissions",
} as const;
