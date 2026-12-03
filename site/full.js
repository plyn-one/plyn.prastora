// Prastora: the whole core, for a page that holds its first-paint rules inline (subset.mjs, CONNECT.md). The page
// links the core with media="print" and data-prastora-full, so the core never holds the first paint; once it has
// arrived it serves the screen too. Without scripts the inline rules alone style everything the page holds.
for (const link of document.querySelectorAll('link[data-prastora-full]')) {
  const all = () => { link.media = 'all'; };
  if (link.sheet) all(); else link.addEventListener('load', all, { once: true });
}
