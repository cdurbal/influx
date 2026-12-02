// Whether a build says what the delegated link leaves to the browser (RUE-A §1, G3): an internal link
// without a language prefix reloads the page, and outside production the client writes it to the console
// (`[influx:link] …`), which the journeys of the e2e run count as a finding. The flag is inlined at build
// time by next.config.ts, which is where the environment is read (02 §12.3): no component reads it.
// Pure, with the environment given.

/** The environment the flag reads `INFLUX_ENV` from: `process.env`, or a test double. */
export type LinkReportEnvironment = Readonly<
  Record<string, string | undefined>
>;

/** The name of the inlined variable, read by `ClientLinks`. */
export const LINK_REPORT_VARIABLE = "INFLUX_LINK_REPORT";

/** The part of the Next.js configuration that turns the report on, or an object without `env` in production. */
export function linkReportConfig(environment: LinkReportEnvironment): {
  env?: Record<string, string>;
} {
  return environment.INFLUX_ENV === "production"
    ? {}
    : { env: { [LINK_REPORT_VARIABLE]: "on" } };
}
