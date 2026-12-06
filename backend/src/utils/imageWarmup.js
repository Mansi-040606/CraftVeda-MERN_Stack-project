import { presetUrl, isCloudinaryImageUrl } from '../../../shared/imagePresets.js';

// WHERE USED: scripts/warmImages.js (scheduled/startup cache warm pass).
// HOW USED: builds every preset URL for stored product/cover/avatar assets and
// fetches them with a small worker pool so the first real visitor gets warm
// Cloudinary cache entries instead of on-demand transform latency.

// HOW USED: browser-like Accept header — f_auto picks format from it; a bot-style
// header would warm a DIFFERENT derived asset than the browser later requests.
const BROWSER_ACCEPT = 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8';

// HOW USED: worker-pool size — low enough to be polite, high enough that a
// full pass finishes quickly.
const DEFAULT_CONCURRENCY = 4;

// HOW USED: which presets each stored asset role is actually served with on
// the site (anything the frontend never requests is not worth a cache entry).
export const WARM_PRESETS_BY_ROLE = Object.freeze({
  // product gallery/cards/detail/lightbox
  product: ['card_360', 'card_640', 'detail_640', 'detail_1000', 'thumb_140', 'lightbox_1600'],
  cover: ['lightbox_1600'],
  avatar: ['avatar_160'],
});

// HOW USED: builds the full request list — one preset URL per (asset, preset)
// pair, deduplicated across assets.
export const buildWarmUrls = (assets) => {
  const seen = new Set();
  for (const { url, role } of assets) {
    if (!isCloudinaryImageUrl(url)) continue;
    for (const name of WARM_PRESETS_BY_ROLE[role] || []) {
      seen.add(presetUrl(url, name));
    }
  }
  return [...seen];
};

// HOW USED: requests every URL with a small worker pool using the browser
// Accept header; returns aggregate stats (total/ok/failed/ms/bytes) and reports
// each result through onResult for logging.
export const warmUrls = async (urls, { concurrency = DEFAULT_CONCURRENCY, onResult } = {}) => {
  const started = Date.now();
  const queue = [...urls];
  const stats = { total: urls.length, ok: 0, failed: 0, ms: 0, bytes: 0 };

  const worker = async () => {
    for (;;) {
      const url = queue.shift();
      if (!url) return;
      const t0 = Date.now();
      let ok = false;
      let status = 0;
      let bytes = 0;
      try {
        const res = await fetch(url, { headers: { accept: BROWSER_ACCEPT } });
        status = res.status;
        const buf = await res.arrayBuffer();
        bytes = buf.byteLength;
        ok = res.ok;
      } catch {
        ok = false;
      }
      const ms = Date.now() - t0;
      stats.ok += ok ? 1 : 0;
      stats.failed += ok ? 0 : 1;
      stats.bytes += bytes;
      onResult?.({ url, ms, ok, status });
    }
  };

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  stats.ms = Date.now() - started;
  return stats;
};
