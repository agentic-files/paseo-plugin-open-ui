/** Returns every complete `<style>` block, safe to inject into the preview head. */
export function extractCompleteStyles(html: string): string {
  const matches = html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi);
  return matches ? matches.join("") : "";
}

/**
 * Prepares accumulated streaming HTML for preview injection.
 * Removes blocks that must not run while incomplete, then keeps the body content.
 */
export function processPartialHtml(html: string): string {
  let result = html;

  result = result.replace(/<[^>]*$/, "");
  result = result.replace(/<(style|script|head)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  result = result.replace(/<(style|script|head)\b[^>]*>[\s\S]*$/gi, "");
  result = result.replace(/&[a-zA-Z0-9#]*$/, "");

  const body = result.match(/<body[^>]*>([\s\S]*)/i);
  if (body) {
    result = body[1]!;
    result = result.replace(/<\/body>[\s\S]*/i, "");
  }

  return result;
}
