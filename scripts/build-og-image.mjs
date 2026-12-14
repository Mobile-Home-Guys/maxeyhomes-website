/**
 * Builds the link-preview card (Open Graph / Twitter) as a static 1200×630
 * JPEG: a real photograph from the site, the dealer's logo on a white badge,
 * one large headline and one line of contact detail. Slack, iMessage,
 * Facebook and email clients show this image when a link to the site is
 * shared, often at 300–400px wide, so nothing on it is small.
 *
 *   node scripts/build-og-image.mjs
 *
 * Reads `og` below, writes `app/opengraph-image.jpg` and
 * `app/twitter-image.jpg` (Next serves both by file convention and adds the
 * absolute URLs, sizes and alt text to every page's <head>). Re-run it after
 * changing the photograph, logo or words, and commit the output.
 */
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const og = {
  /* Marathon Homes' own photograph of The Coleman, from Maxey's catalogue.
     Not `public/photos/hero-home.jpg`: that one is a stock exterior standing
     in until the lot is photographed (see lib/photos.ts), and a shared link
     should not show a stranger's house. Swap in a photo of the lot when
     there is one. */
  photo: "public/photos/homes/the-coleman-exterior.webp",
  /** Vertical focus of the crop, 0 = top, 1 = bottom. */
  focusY: 0.6,
  /* Square lockup on a white ground; its margin is trimmed off and it is
     drawn taller than a wide wordmark would be so "MAXEY" stays readable. */
  logo: "public/logo.png",
  logoH: 168,
  headline: ["Manufactured homes", "in Norman, Oklahoma"],
  detail: "2548 Melba Ln, Norman  ·  405-288-1093",
  alt: "Maxey Custom Homes — manufactured homes in Norman, Oklahoma",
};

const W = 1200;
const H = 630;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function main() {
  const photoMeta = await sharp(join(root, og.photo)).metadata();
  const scale = Math.max(W / photoMeta.width, H / photoMeta.height);
  const sw = Math.round(photoMeta.width * scale);
  const sh = Math.round(photoMeta.height * scale);
  const left = Math.round((sw - W) / 2);
  const top = Math.max(0, Math.min(sh - H, Math.round((sh - H) * og.focusY)));
  const photo = await sharp(join(root, og.photo))
    .resize(sw, sh)
    .extract({ left, top, width: W, height: H })
    .toBuffer();

  // Logo on a white badge, top left.
  const logoH = og.logoH;
  const logo = await sharp(join(root, og.logo))
    .trim({ background: "#ffffff", threshold: 30 })
    .resize({ height: logoH })
    .png()
    .toBuffer();
  const logoW = (await sharp(logo).metadata()).width;
  const padX = 18;
  const padY = 14;
  const badgeW = logoW + padX * 2;
  const badgeH = logoH + padY * 2;
  const badge = Buffer.from(
    `<svg width="${badgeW}" height="${badgeH}" xmlns="http://www.w3.org/2000/svg">
       <rect width="${badgeW}" height="${badgeH}" rx="18" fill="#ffffff"/>
     </svg>`,
  );

  const lineH = 76;
  const detailY = H - 56;
  const lastHeadY = detailY - 62;
  const headlines = og.headline
    .map((line, i) => {
      const y = lastHeadY - (og.headline.length - 1 - i) * lineH;
      return `<text x="60" y="${y}" class="h">${esc(line)}</text>`;
    })
    .join("");

  const overlay = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
       <defs>
         <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0" stop-color="#000" stop-opacity="0"/>
           <stop offset="0.35" stop-color="#000" stop-opacity="0.15"/>
           <stop offset="1" stop-color="#000" stop-opacity="0.82"/>
         </linearGradient>
         <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0" stop-color="#000" stop-opacity="0.25"/>
           <stop offset="1" stop-color="#000" stop-opacity="0"/>
         </linearGradient>
         <style>
           .h { font-family: 'Inter'; font-weight: 800; font-size: 68px; fill: #ffffff; letter-spacing: -1.5px; }
           .d { font-family: 'Inter'; font-weight: 600; font-size: 32px; fill: #ffffff; fill-opacity: 0.92; }
         </style>
       </defs>
       <rect width="${W}" height="200" fill="url(#top)"/>
       <rect y="${H - 340}" width="${W}" height="340" fill="url(#shade)"/>
       ${headlines}
       <text x="60" y="${detailY}" class="d">${esc(og.detail)}</text>
     </svg>`,
  );

  const out = await sharp(photo)
    .composite([
      { input: overlay, top: 0, left: 0 },
      { input: badge, top: 40, left: 48 },
      { input: logo, top: 40 + padY, left: 48 + padX },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();

  for (const name of ["opengraph-image", "twitter-image"]) {
    writeFileSync(join(root, "app", `${name}.jpg`), out);
    writeFileSync(join(root, "app", `${name}.alt.txt`), og.alt);
  }
  console.log(`app/opengraph-image.jpg  ${W}×${H}  ${(out.length / 1024).toFixed(0)} KB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

