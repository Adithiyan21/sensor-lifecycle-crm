// Where the site is mounted.
// - Salesforce Experience site (UIBundle): the platform injects window.SFDC_ENV.basePath, e.g. "/website".
// - Local dev / plain static hosting: empty string (site at "/").
const raw = globalThis.SFDC_ENV?.basePath
export const BASE_PATH = typeof raw === 'string' ? raw.replace(/\/+$/, '') : ''

/** Prefix a root-relative public file path ("/images/x.webp") with the site base path. Other values pass through. */
export function publicUrl(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? `${BASE_PATH}${path}` : path
}
