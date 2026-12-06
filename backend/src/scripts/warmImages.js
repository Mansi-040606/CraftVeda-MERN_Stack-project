import 'dotenv/config';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Artisan from '../models/Artisan.js';
import { buildWarmUrls, warmUrls } from '../utils/imageWarmup.js';

// WHERE USED: standalone ops script — `node src/scripts/warmImages.js [--dry-run]`.
// HOW USED: reads image URLs already in Mongo, builds every preset derivative
// URL and GETs them so Cloudinary edge-caches are warm before real visitors
// arrive; safe to re-run any time; --dry-run only prints what would be warmed.
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/craftveda';
const DRY_RUN = process.argv.includes('--dry-run');

// HOW USED: gathers every image reference (product + artisan) the site will request.
const collectAssets = async () => {
  const assets = [];

  // QUERY: main — active products' image URLs (the ones shop pages display).
  const products = await Product.find({ isActive: true })
    .select('images')
    .lean();
  for (const product of products) {
    for (const url of product.images || []) assets.push({ url, role: 'product' });
  }

  // QUERY: all artisan profile + cover images (artisans listing / store pages).
  const artisans = await Artisan.find({}).select('profileImage coverImage').lean();
  for (const artisan of artisans) {
    if (artisan.coverImage) assets.push({ url: artisan.coverImage, role: 'cover' });
    if (artisan.profileImage) assets.push({ url: artisan.profileImage, role: 'avatar' });
  }

  return assets;
};

// WHERE USED: entry point of the warm script.
// HOW USED: connect → collect assets → warm preset URLs (unless --dry-run) →
// report stats and close the connection.
const run = async () => {
  await mongoose.connect(MONGO_URI);

  const assets = await collectAssets();
  const urls = buildWarmUrls(assets);
  console.log(
    `Found ${assets.length} image references; ${urls.length} preset URLs to warm.`
  );

  if (DRY_RUN) {
    await mongoose.connection.close();
    return;
  }
  if (urls.length === 0) {
    console.log('Nothing to warm.');
    await mongoose.connection.close();
    return;
  }

  console.log('Warming (concurrency 4, browser Accept header)...');
  let done = 0;
  const stats = await warmUrls(urls, {
    onResult: ({ ok, ms }) => {
      done += 1;
      if (!ok || done % 40 === 0 || done === urls.length) {
        console.log(
          `  ${done}/${urls.length} done${ok ? '' : ' — request failed'} (${ms} ms)`
        );
      }
    },
  });

  console.log(
    `Warmed ${stats.ok}/${stats.total} URLs in ${(stats.ms / 1000).toFixed(1)} s ` +
      `(${(stats.bytes / 1024).toFixed(0)} KB fetched${stats.failed ? `, ${stats.failed} FAILED` : ''}).`
  );

  await mongoose.connection.close();
  // HOW USED: non-zero exit only when a preset failed — a cold entry would
  // just resurface as a slow first request.
  if (stats.failed > 0) process.exitCode = 1;
};

run().catch((err) => {
  console.error('warmImages failed:', err.message);
  process.exit(1);
});
