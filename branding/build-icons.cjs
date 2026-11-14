// Renders the Taskis logo (branding/taskis-logo.svg) into every icon and splash the apps use.
// Run from the repo root:  node branding/build-icons.cjs
const path = require('path');
const fs = require('fs');
const sharp = require(path.join(__dirname, '..', 'frontend', 'node_modules', 'sharp'));

const REPO = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(__dirname, 'taskis-logo.svg'), 'utf8');

// the bubble + check + dot, without the gradient tile behind them
const GLYPH = svg.match(/<path mask[\s\S]*<circle cx="800" cy="256" r="74"[^>]*\/>/)[0];
const DEFS = svg.match(/<defs>[\s\S]*<\/defs>/)[0];
const wrap = (inner, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${DEFS}${extra}${inner}</svg>`;

const TILE = (rx) => `<rect width="1024" height="1024" rx="${rx}" fill="url(#bg)"/><rect width="1024" height="1024" rx="${rx}" fill="url(#shine)"/>`;
const variants = {
  rounded: wrap(TILE(232) + GLYPH),                       // the logo as designed
  square: wrap(TILE(0) + GLYPH),                          // full-bleed, for stores / iOS (they apply their own mask)
  round: wrap(`<clipPath id="c"><circle cx="512" cy="512" r="512"/></clipPath><g clip-path="url(#c)">${TILE(0)}${GLYPH}</g>`),
  background: wrap(TILE(0)),                              // adaptive icon background layer
  // adaptive icon foreground: glyph shrunk into the safe zone, transparent around it
  foreground: wrap(`<g transform="translate(512 512) scale(0.74) translate(-543 -541)">${GLYPH}</g>`),
  // splash: glyph on the app's dark background, so the launch screen is calm
};

const render = (key, size) => sharp(Buffer.from(variants[key]), { density: 96 }).resize(size, size).png();
const out = (...p) => path.join(REPO, ...p);
const save = async (key, size, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await render(key, size).toFile(file); };

async function splash(w, h, file) {
  const side = Math.round(Math.min(w, h) * 0.34);
  const icon = await render('rounded', side).toBuffer();
  await sharp({ create: { width: w, height: h, channels: 3, background: '#0f0f11' } })
    .composite([{ input: icon, left: Math.round((w - side) / 2), top: Math.round((h - side) / 2) }])
    .png().toFile(file);
}

(async () => {
  // masters
  await save('rounded', 1024, out('branding', 'taskis-logo-1024.png'));
  await save('rounded', 512, out('branding', 'taskis-logo-512.png'));
  await save('rounded', 192, out('branding', 'taskis-logo-192.png'));

  // web / PWA
  await save('rounded', 512, out('frontend/public/icon-512.png'));
  await save('rounded', 192, out('frontend/public/icon-192.png'));
  await save('square', 180, out('frontend/public/apple-touch-icon.png'));
  fs.writeFileSync(out('frontend/public/logo.svg'), svg);
  fs.writeFileSync(out('frontend/src/app/icon.svg'), svg);

  // Android launcher
  const dens = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
  const res = out('mobile/android/app/src/main/res');
  for (const [d, [launcher, layer]] of Object.entries(dens)) {
    const dir = path.join(res, `mipmap-${d}`);
    await save('rounded', launcher, path.join(dir, 'ic_launcher.png'));
    await save('round', launcher, path.join(dir, 'ic_launcher_round.png'));
    await save('foreground', layer, path.join(dir, 'ic_launcher_foreground.png'));
    await save('background', layer, path.join(dir, 'ic_launcher_background.png'));
  }
  const adaptive = (name) => fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', name),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>');
  adaptive('ic_launcher.xml');
  adaptive('ic_launcher_round.xml');

  // Android splash (every density the project already ships)
  const sizes = fs.readdirSync(res).filter((n) => /^drawable(-(land|port)-\w+)?$/.test(n));
  for (const dir of sizes) {
    const file = path.join(res, dir, 'splash.png');
    if (!fs.existsSync(file)) continue;
    const m = await sharp(file).metadata();
    await splash(m.width, m.height, file + '.tmp');
    fs.renameSync(file + '.tmp', file);
  }

  // iOS
  await save('square', 1024, out('mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'));
  for (const n of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    await splash(2732, 2732, out('mobile/ios/App/App/Assets.xcassets/Splash.imageset', n));
  }

  // source for @capacitor/assets and the Play Store listing
  await save('square', 1024, out('mobile/assets/icon-source.png'));
  await save('square', 1024, out('play-store-assets/app-icon-1024-source.png'));
  await save('square', 512, out('play-store-assets/app-icon-512.png'));

  // Play Store feature graphic 1024x500
  const icon = await render('rounded', 300).toBuffer();
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f0f11"/><stop offset="1" stop-color="#1a1a24"/></linearGradient>
    <linearGradient id="bar" x1="0" x2="1"><stop offset="0" stop-color="#7a3df0"/><stop offset="1" stop-color="#0fb5d6"/></linearGradient></defs>
    <rect width="1024" height="500" fill="url(#g)"/>
    <text x="430" y="250" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="96" fill="#fff">Taskis</text>
    <text x="434" y="312" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#9aa0b4">Team chat, calls and files</text>
    <text x="434" y="354" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#9aa0b4">in one private place.</text>
    <rect x="434" y="372" width="84" height="7" rx="3.5" fill="url(#bar)"/></svg>`);
  await sharp(text).composite([{ input: icon, left: 98, top: 100 }]).png().toFile(out('play-store-assets/feature-graphic-1024x500.png'));
  console.log('done');
})();
