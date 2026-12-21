// Short signed tokens of the authentication journeys (docs/mvp/21 §4, J3-C rule 8; §3 EC-3, EC-4
// and EC-24): the login journey (15 min), the sign-up token (30 min), the member
// re-authentication journey (15 min, J7 decision 4) and the social OAuth CSRF binding token
// (10 min, docs/social-apis/02 §4.2, SAB-03). The session identifier is NOT one of them: it is
// opaque, never signed, and only its SHA-256 hash is stored.
// - Signed by the signer of @fastify/cookie (HMAC-SHA-256), key AUTH_TOKEN_SIGNING_SECRET, which
//   signs nothing else. The signature is checked in constant time (timingSafeEqual, read in
//   @fastify/cookie 11.1.2) BEFORE anything of the value is decoded; then zod.
// - The expiry is inside the signed value: the cookie's Max-Age is only a hint to the browser,
//   which the client controls.
// - The type is part of the value and of the schema: a login token is never accepted as a
//   sign-up token, nor the reverse.
// - Readable by the browser's owner (base64url JSON, signed, not encrypted): it never holds a
//   code, a password or a GoTrue token (RG-J3-7 of the J3 conformity opinion).
import { SOCIAL_NETWORK_CODES } from "@influx/contracts/social";
import { Signer } from "@fastify/cookie";
import * as z from "zod";

/** Version of the token format: a change of content makes the previous tokens unreadable. */
export const AUTH_TOKEN_VERSION = 1;

/** Lifetimes, in seconds (J3-C rule 8). */
export const LOGIN_TOKEN_TTL_SECONDS = 15 * 60;
export const SIGNUP_TOKEN_TTL_SECONDS = 30 * 60;
/** The re-authentication journey lives as long as a login journey; its code dies at 10 min (RG136). */
export const REAUTH_TOKEN_TTL_SECONDS = 15 * 60;
/** Social OAuth anti-CSRF cookie token lifetime, aligned with social.oauth_states (03 RG-SA05). */
export const SOCIAL_OAUTH_TOKEN_TTL_SECONDS = 10 * 60;

/** A signed value longer than this is refused before any computation. */
const MAX_TOKEN_LENGTH = 2_048;

const epochSeconds = z.number().int().positive();
const normalisedEmail = z.email().max(254);

/** The login journey: which send it follows, for which address, with which phrase (RG47, RG48). */
const loginTokenSchema = z.strictObject({
  typ: z.literal("login"),
  v: z.literal(AUTH_TOKEN_VERSION),
  exp: epochSeconds,
  /** Random reference (uuid v4) of the leads.transactional_sends row (EC-3 point 1). */
  ref: z.uuid({ version: "v4" }),
  email: normalisedEmail,
  /** Matching phrase shown on the page and in the e-mail (05 RG128 to RG134). */
  phrase: z.string().min(1).max(64),
});

/** Emitted after a verified code when no account exists yet (EC-4 point 1). */
const signupTokenSchema = z.strictObject({
  typ: z.literal("signup"),
  v: z.literal(AUTH_TOKEN_VERSION),
  exp: epochSeconds,
  verifiedAt: epochSeconds,
  authUserId: z.uuid(),
  email: normalisedEmail,
  /** Door the person came through: a default only, the role is chosen on screen 3 (EC-4 (3)). */
  door: z.enum(["advertiser", "creator"]),
});

/**
 * The journey of a re-authentication code (05 RG57, RG47; J7 decision 4): which send it follows,
 * from which member session, for which action. Held by the page, sent back with the code.
 */
const reauthTokenSchema = z.strictObject({
  typ: z.literal("reauth"),
  v: z.literal(AUTH_TOKEN_VERSION),
  exp: epochSeconds,
  /** Random reference (uuid v4) of the leads.transactional_sends row: the attempts key. */
  ref: z.uuid({ version: "v4" }),
  /** The member session the code was asked from, the only one it can mark. */
  sid: z.uuid(),
  purpose: z.enum(["email_change", "data_export", "account_deletion"]),
});

/**
 * Signed nonce binding of `__Host-influx-social-oauth` for an in-flight OAuth flow
 * (docs/social-apis/02 §4.2, 03 RG-SA05/RG-SA06).
 */
const socialOauthTokenSchema = z.strictObject({
  typ: z.literal("social_oauth"),
  v: z.literal(AUTH_TOKEN_VERSION),
  exp: epochSeconds,
  nonce: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
  network: z.enum(SOCIAL_NETWORK_CODES),
});

export type LoginToken = z.infer<typeof loginTokenSchema>;
export type SignupToken = z.infer<typeof signupTokenSchema>;
export type ReauthToken = z.infer<typeof reauthTokenSchema>;
export type SocialOauthToken = z.infer<typeof socialOauthTokenSchema>;
export type LoginTokenContent = Omit<LoginToken, "typ" | "v" | "exp">;
export type SignupTokenContent = Omit<SignupToken, "typ" | "v" | "exp">;
export type ReauthTokenContent = Omit<ReauthToken, "typ" | "v" | "exp">;
export type SocialOauthTokenContent = Omit<
  SocialOauthToken,
  "typ" | "v" | "exp"
>;

export type AuthTokenCodec = {
  issueLogin(content: LoginTokenContent, now: Date): string;
  issueSignup(content: SignupTokenContent, now: Date): string;
  issueReauth(content: ReauthTokenContent, now: Date): string;
  issueSocialOauth(content: SocialOauthTokenContent, now: Date): string;
  /** The token if its signature, type, version and expiry hold at `now`; null otherwise. */
  readLogin(value: string | undefined, now: Date): LoginToken | null;
  readSignup(value: string | undefined, now: Date): SignupToken | null;
  readReauth(value: string | undefined, now: Date): ReauthToken | null;
  readSocialOauth(
    value: string | undefined,
    now: Date,
  ): SocialOauthToken | null;
};

function secondsOf(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

export function createAuthTokenCodec(signingSecret: string): AuthTokenCodec {
  const signer = new Signer(signingSecret, "sha256");

  function issue(
    payload: LoginToken | SignupToken | ReauthToken | SocialOauthToken,
  ): string {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
      "base64url",
    );
    return signer.sign(encoded);
  }

  function read<Schema extends z.ZodType<{ exp: number }>>(
    schema: Schema,
    value: string | undefined,
    now: Date,
  ): z.infer<Schema> | null {
    if (value === undefined || value.length > MAX_TOKEN_LENGTH) {
      return null;
    }
    // Signature first, in constant time: nothing of an unsigned value is decoded.
    const unsigned = signer.unsign(value);
    if (!unsigned.valid || unsigned.value === null) {
      return null;
    }
    let decoded: unknown;
    try {
      decoded = JSON.parse(
        Buffer.from(unsigned.value, "base64url").toString("utf8"),
      );
    } catch {
      // A signed value that is not JSON: only a change of format can produce it. Refused.
      return null;
    }
    const parsed = schema.safeParse(decoded);
    if (!parsed.success || parsed.data.exp <= secondsOf(now)) {
      return null;
    }
    return parsed.data;
  }

  return {
    issueLogin(content, now) {
      // Type, version and expiry last: nothing of the content can replace them.
      return issue({
        ...content,
        typ: "login",
        v: AUTH_TOKEN_VERSION,
        exp: secondsOf(now) + LOGIN_TOKEN_TTL_SECONDS,
      });
    },
    issueSignup(content, now) {
      // Type, version and expiry last: nothing of the content can replace them.
      return issue({
        ...content,
        typ: "signup",
        v: AUTH_TOKEN_VERSION,
        exp: secondsOf(now) + SIGNUP_TOKEN_TTL_SECONDS,
      });
    },
    issueReauth(content, now) {
      // Type, version and expiry last: nothing of the content can replace them.
      return issue({
        ...content,
        typ: "reauth",
        v: AUTH_TOKEN_VERSION,
        exp: secondsOf(now) + REAUTH_TOKEN_TTL_SECONDS,
      });
    },
    issueSocialOauth(content, now) {
      // Type, version and expiry last: nothing of the content can replace them.
      return issue({
        ...content,
        typ: "social_oauth",
        v: AUTH_TOKEN_VERSION,
        exp: secondsOf(now) + SOCIAL_OAUTH_TOKEN_TTL_SECONDS,
      });
    },
    readLogin(value, now) {
      return read(loginTokenSchema, value, now);
    },
    readSignup(value, now) {
      return read(signupTokenSchema, value, now);
    },
    readReauth(value, now) {
      return read(reauthTokenSchema, value, now);
    },
    readSocialOauth(value, now) {
      return read(socialOauthTokenSchema, value, now);
    },
  };
}
