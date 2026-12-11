// Builds the home-screen app icons (public/pwa/*, app/apple-icon.png) from
// the full NUA-ARTE logo, text included, centred on white.
// Run: node scripts/make-pwa-icons.mjs
import sharp from "sharp";
const src = "public/images/ChatGPT Image Sep 28, 2026, 10_18_38 PM.png";
const logo = await sharp(src).flatten({ background: "#ffffff" }).trim({ threshold: 10 }).png().toBuffer();
async function make(out, size, pad) {
  const inner = Math.round(size * (1 - 2 * pad));
  const m = await sharp(logo).resize(inner, inner, { fit: "contain", background: "#ffffff" }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: "#ffffff" } })
    .composite([{ input: m, gravity: "center" }]).png().toFile(out);
}
await make("public/pwa/icon-192.png", 192, 0.07);
await make("public/pwa/icon-512.png", 512, 0.07);
await make("public/pwa/maskable-512.png", 512, 0.2);
await make("public/pwa/apple-touch-icon.png", 180, 0.08);
await make("app/apple-icon.png", 180, 0.08);
