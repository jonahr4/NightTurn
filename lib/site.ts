// Where the public pages live. The policy text is not in the app binary: it is read
// from the hosted page, so it can be corrected without a release.
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://marginalia.jonahrothman.com').replace(/\/$/, '');
export const SUPPORT_EMAIL = 'support@jonahrothman.com';
