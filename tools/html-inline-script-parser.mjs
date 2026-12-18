export function extractInlineScripts(html) {
  return [...String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(([, attributes, body]) => !/\bsrc\s*=/i.test(attributes) && body.trim().length > 0)
    .map(([, , body]) => body);
}
