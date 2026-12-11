/**
 * Public constants for the site-wide access gate.
 * Never put LIGHTHOUSE_ACCESS_CODE here.
 */

export const ACCESS_COOKIE_NAME = "lighthouse_access";

/** ~10 years in seconds */
export const ACCESS_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 10;

/** Fixed message HMAC'd with the env access code — not the code itself. */
export const ACCESS_TOKEN_MESSAGE = "project-lighthouse.site-access.v1";

export const ACCESS_GATE_PATH = "/access";
export const ACCESS_API_PATH = "/api/access";
