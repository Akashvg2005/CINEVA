import fs from "node:fs";
import path from "node:path";

const movies = [
  {
    slug: "nocturne-in-amber",
    title: "NOCTURNE IN AMBER",
    tagline: "Every memory leaves a burn on the celluloid.",
    director: "CLARA VANCE",
    accent: "#E59A3C",
    secondary: "#4A1E0E",
    motif: "eclipse",
  },
  {
    slug: "glass-meridian",
    title: "GLASS MERIDIAN",
    tagline: "Beyond the event horizon, silence has weight.",
    director: "KENJI TAKAHASHI",
    accent: "#38BDF8",
    secondary: "#0B2447",
    motif: "orbit",
  },
  {
    slug: "velvet-static",
    title: "VELVET STATIC",
    tagline: "Tune in after midnight.",
    director: "JULIAN MERCER",
    accent: "#F43F5E",
    secondary: "#2E1035",
    motif: "waves",
  },
  {
    slug: "the-cartographers-sea",
    title: "THE CARTOGRAPHER'S SEA",
    tagline: "Some islands only appear when the tide forgets.",
    director: "ALISTAIR FINCH",
    accent: "#2DD4BF",
    secondary: "#0D3338",
    motif: "horizon",
  },
  {
    slug: "cinder-crown",
    title: "CINDER CROWN",
    tagline: "A kingdom built on ash remembers every spark.",
    director: "MATEO IBARRA",
    accent: "#FB7135",
    secondary: "#33110B",
    motif: "monolith",
  },
  {
    slug: "paper-lanterns-kyoto",
    title: "PAPER LANTERNS OF KYOTO",
    tagline: "Seven nights. Four generations. One wooden bridge.",
    director: "HARUKA SATO",
    accent: "#FBBF24",
    secondary: "#451A12",
    motif: "arch",
  },
  {
    slug: "neon-requiem",
    title: "NEON REQUIEM",
    tagline: "In Neo-Seoul, rain washes everything except debt.",
    director: "MIN-JUN PARK",
    accent: "#A855F7",
    secondary: "#141B41",
    motif: "rain",
  },
  {
    slug: "emerald-solstice",
    title: "EMERALD SOLSTICE",
    tagline: "The forest keeps its own calendar.",
    director: "NORA LINDQVIST",
    accent: "#34D399",
    secondary: "#062C22",
    motif: "prism",
  },
  {
    slug: "silver-overture",
    title: "SILVER OVERTURE",
    tagline: "One night at the Palais Garnier changes everything.",
    director: "ÉLODIE LAURENT",
    accent: "#CBD5E1",
    secondary: "#1E293B",
    motif: "spire",
  },
  {
    slug: "parallel-echo",
    title: "PARALLEL ECHO",
    tagline: "Two lives, separated by a single missed train.",
    director: "ELENA ROSTOVA",
    accent: "#F472B6",
    secondary: "#1F1638",
    motif: "pulse",
  },
];

function escapeXml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function motifSvg(motif, accent, secondary, w, h) {
  const cx = w / 2;
  const cy = h * 0.44;
  switch (motif) {
    case "eclipse":
      return `
        <circle cx="${cx}" cy="${cy}" r="${w * 0.28}" fill="url(#glow)" opacity="0.9"/>
        <circle cx="${cx}" cy="${cy}" r="${w * 0.2}" fill="#050507"/>
        <circle cx="${cx}" cy="${cy}" r="${w * 0.205}" fill="none" stroke="${accent}" stroke-width="2" opacity="0.85"/>
        <line x1="0" y1="${cy + w * 0.22}" x2="${w}" y2="${cy + w * 0.22}" stroke="${accent}" stroke-opacity="0.22" stroke-width="1"/>
      `;
    case "orbit":
      return `
        <ellipse cx="${cx}" cy="${cy}" rx="${w * 0.36}" ry="${w * 0.12}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.7"/>
        <ellipse cx="${cx}" cy="${cy}" rx="${w * 0.25}" ry="${w * 0.25}" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="4 6" opacity="0.45"/>
        <circle cx="${cx}" cy="${cy}" r="${w * 0.11}" fill="url(#glow)"/>
        <circle cx="${cx + w * 0.28}" cy="${cy - w * 0.08}" r="6" fill="#ffffff"/>
      `;
    case "waves":
      return `
        ${[0, 1, 2, 3, 4, 5]
          .map(
            (i) =>
              `<path d="M 0 ${cy + i * 22} Q ${w * 0.25} ${cy - 35 + i * 18}, ${cx} ${cy + i * 20} T ${w} ${cy + i * 18}" fill="none" stroke="${accent}" stroke-width="${2.2 - i * 0.25}" opacity="${0.85 - i * 0.11}"/>`
          )
          .join("")}
      `;
    case "horizon":
      return `
        <circle cx="${cx}" cy="${cy - 20}" r="${w * 0.18}" fill="url(#glow)" opacity="0.7"/>
        <rect x="0" y="${cy + 10}" width="${w}" height="${h - cy}" fill="${secondary}" opacity="0.65"/>
        ${[0, 1, 2, 3, 4].map((i) => `<line x1="${w * 0.15 + i * 25}" y1="${cy + 26 + i * 18}" x2="${w * 0.85 - i * 25}" y2="${cy + 26 + i * 18}" stroke="${accent}" stroke-width="1.5" opacity="${0.7 - i * 0.12}"/>`).join("")}
      `;
    case "monolith":
      return `
        <polygon points="${cx - w * 0.09},${cy + w * 0.34} ${cx - w * 0.05},${cy - w * 0.3} ${cx + w * 0.05},${cy - w * 0.3} ${cx + w * 0.09},${cy + w * 0.34}" fill="#080708" stroke="${accent}" stroke-width="1.6"/>
        <circle cx="${cx}" cy="${cy - w * 0.18}" r="${w * 0.24}" fill="url(#glow)" opacity="0.35"/>
      `;
    case "arch":
      return `
        <path d="M ${cx - w * 0.24} ${cy + w * 0.25} L ${cx - w * 0.24} ${cy - w * 0.05} A ${w * 0.24} ${w * 0.24} 0 0 1 ${cx + w * 0.24} ${cy - w * 0.05} L ${cx + w * 0.24} ${cy + w * 0.25}" fill="none" stroke="${accent}" stroke-width="2" opacity="0.75"/>
        <circle cx="${cx}" cy="${cy + 10}" r="${w * 0.11}" fill="url(#glow)" opacity="0.95"/>
      `;
    case "rain":
      return `
        ${Array.from({ length: 18 })
          .map((_, i) => {
            const x = ((i + 1) / 19) * w;
            const y1 = (i % 3) * 40 + 40;
            return `<line x1="${x}" y1="${y1}" x2="${x - 18}" y2="${y1 + h * 0.45}" stroke="${accent}" stroke-width="1.2" opacity="${0.25 + (i % 4) * 0.15}"/>`;
          })
          .join("")}
        <rect x="${cx - w * 0.18}" y="${cy - 40}" width="${w * 0.36}" height="80" fill="none" stroke="${accent}" stroke-width="2" opacity="0.8"/>
      `;
    case "prism":
      return `
        <polygon points="${cx},${cy - w * 0.26} ${cx + w * 0.25},${cy + w * 0.18} ${cx - w * 0.25},${cy + w * 0.18}" fill="none" stroke="${accent}" stroke-width="2" opacity="0.85"/>
        <polygon points="${cx},${cy - w * 0.16} ${cx + w * 0.16},${cy + w * 0.12} ${cx - w * 0.16},${cy + w * 0.12}" fill="url(#glow)" opacity="0.45"/>
      `;
    case "spire":
      return `
        <path d="M ${cx} ${cy - w * 0.3} L ${cx + w * 0.14} ${cy + w * 0.24} L ${cx - w * 0.14} ${cy + w * 0.24} Z" fill="url(#glow)" opacity="0.5"/>
        <line x1="${cx}" y1="${cy - w * 0.35}" x2="${cx}" y2="${cy + w * 0.32}" stroke="#ffffff" stroke-width="1.2" opacity="0.7"/>
      `;
    case "pulse":
    default:
      return `
        <circle cx="${cx - w * 0.08}" cy="${cy}" r="${w * 0.18}" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.75"/>
        <circle cx="${cx + w * 0.08}" cy="${cy}" r="${w * 0.18}" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.45"/>
        <circle cx="${cx}" cy="${cy}" r="${w * 0.08}" fill="url(#glow)"/>
      `;
  }
}

function buildPoster(m) {
  const w = 600;
  const h = 900;
  const words = m.title.split(" ");
  const mid = Math.ceil(words.length / 2);
  const line1 = words.slice(0, mid).join(" ");
  const line2 = words.slice(mid).join(" ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${m.secondary}"/>
      <stop offset="55%" stop-color="#09090D"/>
      <stop offset="100%" stop-color="#040406"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="50%">
      <stop offset="0%" stop-color="${m.accent}" stop-opacity="0.95"/>
      <stop offset="50%" stop-color="${m.accent}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${m.accent}" stop-opacity="0"/>
    </radialGradient>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="table" tableValues="0 0.06"/></feComponentTransfer>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <ellipse cx="${w / 2}" cy="${h * 0.44}" rx="280" ry="280" fill="url(#glow)" opacity="0.45"/>
  ${motifSvg(m.motif, m.accent, m.secondary, w, h)}
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" fill="none" stroke="${m.accent}" stroke-opacity="0.22" stroke-width="1"/>
  <text x="${w / 2}" y="70" text-anchor="middle" fill="${m.accent}" font-family="Georgia, serif" font-size="13" letter-spacing="6" opacity="0.85">A FILM BY ${escapeXml(m.director)}</text>
  <text x="${w / 2}" y="${h - 165}" text-anchor="middle" fill="#F8FAFC" font-family="Georgia, serif" font-size="40" font-weight="bold" letter-spacing="4">${escapeXml(line1)}</text>
  ${line2 ? `<text x="${w / 2}" y="${h - 118}" text-anchor="middle" fill="${m.accent}" font-family="Georgia, serif" font-size="38" font-weight="bold" letter-spacing="4">${escapeXml(line2)}</text>` : ""}
  <text x="${w / 2}" y="${h - 74}" text-anchor="middle" fill="#CBD5E1" font-family="system-ui, sans-serif" font-size="13" letter-spacing="1.5" opacity="0.78">${escapeXml(m.tagline.toUpperCase())}</text>
  <text x="${w / 2}" y="${h - 40}" text-anchor="middle" fill="${m.accent}" font-family="monospace" font-size="11" letter-spacing="4" opacity="0.65">CINEVA OFFICIAL SELECTION</text>
  <rect width="${w}" height="${h}" filter="url(#grain)" pointer-events="none"/>
</svg>`;
}

function buildBackdrop(m) {
  const w = 1600;
  const h = 900;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="glow" cx="62%" cy="44%" r="52%">
      <stop offset="0%" stop-color="${m.accent}" stop-opacity="0.65"/>
      <stop offset="45%" stop-color="${m.secondary}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#050508" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="vignette" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#050508" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#050508" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#050508" stop-opacity="0.8"/>
    </linearGradient>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="table" tableValues="0 0.05"/></feComponentTransfer>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="#050508"/>
  <rect width="${w}" height="${h}" fill="url(#glow)"/>
  <g transform="translate(320, 0)">
    ${motifSvg(m.motif, m.accent, m.secondary, w * 0.75, h)}
  </g>
  <rect width="${w}" height="${h}" fill="url(#vignette)"/>
  <rect width="${w}" height="${h}" filter="url(#grain)"/>
</svg>`;
}

const postersDir = path.join(process.cwd(), "public", "posters");
const backdropsDir = path.join(process.cwd(), "public", "backdrops");
fs.mkdirSync(postersDir, { recursive: true });
fs.mkdirSync(backdropsDir, { recursive: true });

for (const m of movies) {
  fs.writeFileSync(path.join(postersDir, `${m.slug}.svg`), buildPoster(m), "utf8");
  fs.writeFileSync(path.join(backdropsDir, `${m.slug}.svg`), buildBackdrop(m), "utf8");
}

console.log(`Generated ${movies.length} posters and ${movies.length} backdrops.`);
