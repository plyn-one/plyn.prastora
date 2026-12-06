/* A route link that opens the visitor's own maps: Apple Maps on Apple devices, the default maps app on Android
   (geo:), and Google Maps directions in the browser elsewhere — the href the site writes, kept when JS is off. */
const near = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** 'apple', 'android' or 'web', from what the browser says of its system. */
export function routePlatform(nav = globalThis.navigator) {
 const said = String(nav?.userAgentData?.platform || '') + ' ' + String(nav?.platform || '') + ' ' + String(nav?.userAgent || '');
 if (/android/i.test(said)) return 'android';
 if (/iphone|ipad|ipod|mac/i.test(said)) return 'apple';
 return 'web';
}

/** The route's address for a platform; null when the place is not a place. */
export function routeHref(lat, lng, platform, name = '') {
 if (!near(lat, lng)) return null;
 const at = lat + ',' + lng;
 if (platform === 'apple') return 'https://maps.apple.com/?daddr=' + at;
 if (platform === 'android') return 'geo:' + at + '?q=' + at + (name ? '(' + encodeURIComponent(name) + ')' : '');
 return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(at);
}

export function enhanceRoutes(root = document, platform = routePlatform()) {
 if (platform === 'web') return;
 for (const link of root.querySelectorAll('a[data-pr-route]')) {
  const [lat, lng] = link.dataset.prRoute.split(',').map(Number);
  const href = routeHref(lat, lng, platform, link.dataset.prRouteName || '');
  if (href) link.href = href;
 }
}

if (typeof document !== 'undefined') {
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => enhanceRoutes(), { once: true });
 else enhanceRoutes();
}
