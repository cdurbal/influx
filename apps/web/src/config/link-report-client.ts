// Whether this build reports the internal links it leaves to a reload (RUE-A §1, G3): the flag that
// next.config.ts inlines outside production (link-report.ts, LINK_REPORT_VARIABLE). The environment is
// read in src/config/ only (02 §12.3), so `ClientLinks` imports this constant instead of reading it.

/** True in a build made outside production, false in production (the variable is then absent). */
export const REPORTS_UNPREFIXED_LINKS: boolean =
  process.env.INFLUX_LINK_REPORT === "on";
