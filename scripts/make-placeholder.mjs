import sharp from "sharp";

const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#20372c"/>
      <stop offset="0.55" stop-color="#3f5a48"/>
      <stop offset="1" stop-color="#b4764f"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1200" fill="url(#g)"/>
  <g fill="none" stroke="#f4efe6" stroke-opacity="0.28" stroke-width="2">
    <circle cx="1240" cy="240" r="180"/>
    <circle cx="280" cy="920" r="260"/>
    <path d="M0 760 C 360 640 520 980 820 840 S 1320 620 1600 760"/>
  </g>
  <text x="80" y="1080" fill="#f4efe6" font-family="Georgia, serif" font-size="62">Add venue photography</text>
  <text x="84" y="1140" fill="#f4efe6" fill-opacity="0.72" font-family="Helvetica, Arial, sans-serif" font-size="26" letter-spacing="4">REPLACE IN ADMIN / MEDIA</text>
</svg>`);

const info = await sharp(svg).webp({ quality: 82 }).toFile("public/images/placeholder-venue.webp");
console.log(`${info.width}x${info.height} ${Math.round(info.size / 1024)}KB`);
