export function extractInlineScripts(html) {
  return [...String(html).matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script\\s*>/gi)]
    .map(match => match[1]);
}
