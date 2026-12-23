// Render the existing vector logo; no remote services or fonts are required.
import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const logo = await readFile(new URL('../app/icon.svg', import.meta.url));
const root = new URL('../', import.meta.url);
await mkdir(new URL('public/icons/', root), { recursive: true });
for (const size of [192, 512]) {
  await sharp(logo)
    .resize(size, size)
    .png()
    .toFile(new URL(`public/icons/moniq-${size}.png`, root).pathname);
}
await sharp(logo).resize(180, 180).png().toFile(new URL('app/apple-icon.png', root).pathname);
const maskMark = await sharp(logo).resize(320, 320).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0d1b2a' } })
  .composite([{ input: maskMark, left: 96, top: 96 }])
  .png()
  .toFile(new URL('public/icons/moniq-maskable-512.png', root).pathname);
// ICO supports embedded PNG frames; include sizes for browser tabs and bookmarks.
const frames = await Promise.all(
  [16, 32, 48].map((size) => sharp(logo).resize(size, size).png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * frames.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(frames.length, 4);
let offset = header.length;
frames.forEach((frame, i) => {
  const p = 6 + i * 16;
  header[p] = header[p + 1] = [16, 32, 48][i];
  header.writeUInt16LE(1, p + 4);
  header.writeUInt16LE(32, p + 6);
  header.writeUInt32LE(frame.length, p + 8);
  header.writeUInt32LE(offset, p + 12);
  offset += frame.length;
});
await writeFile(new URL('app/favicon.ico', root), Buffer.concat([header, ...frames]));
const social =
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0d1b2a"/><stop offset="1" stop-color="#073b3c"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/><circle cx="1130" cy="590" r="280" fill="#10b981" opacity=".10"/><circle cx="1160" cy="30" r="210" fill="#3b82f6" opacity=".10"/>
<text x="222" y="155" fill="#ffffff" font-family="Arial, sans-serif" font-size="68" font-weight="700">Moniq</text>
<text x="78" y="300" fill="#ffffff" font-family="Arial, sans-serif" font-size="78" font-weight="700">Know your money.</text>
<text x="82" y="374" fill="#a7ebd3" font-family="Arial, sans-serif" font-size="36">Your portfolio, privately.</text>
<rect x="82" y="455" width="1036" height="1" fill="#38606b"/>
<text x="82" y="513" fill="#d5e6ed" font-family="Arial, sans-serif" font-size="25">CAS imports · Investments · Household portfolios</text>
<text x="82" y="557" fill="#a7ebd3" font-family="Arial, sans-serif" font-size="23">Encrypted on your device</text></svg>`);
const mark = await sharp(logo).resize(112, 112).png().toBuffer();
await sharp(social)
  .composite([{ input: mark, left: 80, top: 70 }])
  .png()
  .toFile(new URL('public/moniq-social.png', root).pathname);
console.log('Generated Moniq favicons, home-screen icons, and social preview.');
