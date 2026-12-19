export interface MovieSeed {
  slug: string;
  title: string;
  tagline: string;
  synopsis: string;
  director: string;
  cast: string[];
  genres: string[];
  moodTags: string[];
  durationMinutes: number;
  rating: string;
  releaseDate: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  accentColor: string;
  secondaryColor: string;
  imdbScore: number;
  featured: boolean;
  motif: "eclipse" | "horizon" | "prism" | "waves" | "monolith" | "orbit" | "rain" | "arch" | "spire" | "pulse";
}

export const MOVIES_SEED: MovieSeed[] = [
  {
    slug: "nocturne-in-amber",
    title: "Nocturne in Amber",
    tagline: "Every memory leaves a burn on the celluloid.",
    synopsis:
      "In 1978 Lisbon, a film restorationist discovers an uncredited reel inside a shuttered cinema vault—revealing a vanished actress and a conspiracy stretching across three decades of European cinema.",
    director: "Clara Vance",
    cast: ["Léa Moreau", "Mads Lindqvist", "Tomasz Kowalski"],
    genres: ["Neo-Noir", "Mystery", "Drama"],
    moodTags: ["atmospheric", "melancholic", "slow-burn", "visual"],
    durationMinutes: 138,
    rating: "R",
    releaseDate: "2026-11-14",
    posterUrl: "/posters/nocturne-in-amber.svg",
    backdropUrl: "/backdrops/nocturne-in-amber.svg",
    trailerUrl: "cineva://reel/nocturne-in-amber",
    accentColor: "#E59A3C",
    secondaryColor: "#4A1E0E",
    imdbScore: 8.6,
    featured: true,
    motif: "eclipse",
  },
  {
    slug: "glass-meridian",
    title: "Glass Meridian",
    tagline: "Beyond the event horizon, silence has weight.",
    synopsis:
      "When an orbital observatory loses contact with Earth during a solar flare, its two remaining engineers must pilot a drifting mirror array back through a belt of frozen debris.",
    director: "Kenji Takahashi",
    cast: ["Soraia Mendes", "Dev Patel", "Hanna Lind"],
    genres: ["Sci-Fi", "Thriller"],
    moodTags: ["immersive", "tense", "epic", "cosmic"],
    durationMinutes: 152,
    rating: "PG-13",
    releaseDate: "2026-12-04",
    posterUrl: "/posters/glass-meridian.svg",
    backdropUrl: "/backdrops/glass-meridian.svg",
    trailerUrl: "cineva://reel/glass-meridian",
    accentColor: "#38BDF8",
    secondaryColor: "#0B2447",
    imdbScore: 8.8,
    featured: true,
    motif: "orbit",
  },
  {
    slug: "velvet-static",
    title: "Velvet Static",
    tagline: "Tune in after midnight.",
    synopsis:
      "A pirate radio DJ broadcasting from a snowy mountain repeater begins receiving live song requests from callers who claim to be listening forty years in the future.",
    director: "Julian Mercer",
    cast: ["Maya Hawke", "Caleb Wright", "Nadia Volkov"],
    genres: ["Sci-Fi", "Romance", "Indie"],
    moodTags: ["dreamy", "nostalgic", "intimate", "musical"],
    durationMinutes: 116,
    rating: "PG-13",
    releaseDate: "2026-10-28",
    posterUrl: "/posters/velvet-static.svg",
    backdropUrl: "/backdrops/velvet-static.svg",
    trailerUrl: "cineva://reel/velvet-static",
    accentColor: "#F43F5E",
    secondaryColor: "#2E1035",
    imdbScore: 8.2,
    featured: true,
    motif: "waves",
  },
  {
    slug: "the-cartographers-sea",
    title: "The Cartographer's Sea",
    tagline: "Some islands only appear when the tide forgets.",
    synopsis:
      "A hydrographer and a lighthouse keeper set sail into the North Atlantic to chart an archipelago that vanishes from satellite imagery every equinox.",
    director: "Alistair Finch",
    cast: ["Saoirse Byrne", "Oscar Isaac", "Stellan Borg"],
    genres: ["Adventure", "Drama"],
    moodTags: ["sweeping", "poetic", "contemplative", "oceanic"],
    durationMinutes: 141,
    rating: "PG",
    releaseDate: "2026-11-21",
    posterUrl: "/posters/the-cartographers-sea.svg",
    backdropUrl: "/backdrops/the-cartographers-sea.svg",
    trailerUrl: "cineva://reel/the-cartographers-sea",
    accentColor: "#2DD4BF",
    secondaryColor: "#0D3338",
    imdbScore: 8.4,
    featured: false,
    motif: "horizon",
  },
  {
    slug: "cinder-crown",
    title: "Cinder Crown",
    tagline: "A kingdom built on ash remembers every spark.",
    synopsis:
      "After a volcanic winter cuts off a mountain citadel, an apprentice blacksmith uncovers a forgotten treaty that could end a century-long siege—or ignite it anew.",
    director: "Mateo Ibarra",
    cast: ["Rami Malek", "Florence Pugh", "Idris Bello"],
    genres: ["Action", "Historical", "Drama"],
    moodTags: ["intense", "visceral", "grand", "dark"],
    durationMinutes: 164,
    rating: "R",
    releaseDate: "2026-12-11",
    posterUrl: "/posters/cinder-crown.svg",
    backdropUrl: "/backdrops/cinder-crown.svg",
    trailerUrl: "cineva://reel/cinder-crown",
    accentColor: "#FB7135",
    secondaryColor: "#33110B",
    imdbScore: 8.5,
    featured: true,
    motif: "monolith",
  },
  {
    slug: "paper-lanterns-kyoto",
    title: "Paper Lanterns of Kyoto",
    tagline: "Seven nights. Four generations. One wooden bridge.",
    synopsis:
      "Over the course of the Obon festival, three estranged sisters reunite at their grandfather's riverside tea house to decide whether to sell a two-hundred-year-old heirloom.",
    director: "Haruka Sato",
    cast: ["Sakura Ando", "Hidetoshi Nishijima", "Aoi Miyazaki"],
    genres: ["Drama", "Family"],
    moodTags: ["warm", "heartfelt", "gentle", "quiet"],
    durationMinutes: 124,
    rating: "PG",
    releaseDate: "2026-11-05",
    posterUrl: "/posters/paper-lanterns-kyoto.svg",
    backdropUrl: "/backdrops/paper-lanterns-kyoto.svg",
    trailerUrl: "cineva://reel/paper-lanterns-kyoto",
    accentColor: "#FBBF24",
    secondaryColor: "#451A12",
    imdbScore: 8.3,
    featured: false,
    motif: "arch",
  },
  {
    slug: "neon-requiem",
    title: "Neon Requiem",
    tagline: "In Neo-Seoul, rain washes everything except debt.",
    synopsis:
      "A synthetic-cello prodigy hired to score underground memory-auctions becomes the sole witness to a high-rise heist orchestrated by her own former mentor.",
    director: "Min-jun Park",
    cast: ["Tae-ri Kim", "Steven Yeun", "Jisoo Han"],
    genres: ["Cyberpunk", "Action", "Thriller"],
    moodTags: ["kinetic", "stylish", "neon", "fast-paced"],
    durationMinutes: 132,
    rating: "R",
    releaseDate: "2026-12-01",
    posterUrl: "/posters/neon-requiem.svg",
    backdropUrl: "/backdrops/neon-requiem.svg",
    trailerUrl: "cineva://reel/neon-requiem",
    accentColor: "#A855F7",
    secondaryColor: "#141B41",
    imdbScore: 8.1,
    featured: false,
    motif: "rain",
  },
  {
    slug: "emerald-solstice",
    title: "Emerald Solstice",
    tagline: "The forest keeps its own calendar.",
    synopsis:
      "An acoustic ecologist recording ancient redwoods captures a repeating harmonic pattern beneath the canopy that draws an entire coastal town into an eerie waking dream.",
    director: "Nora Lindqvist",
    cast: ["Rebecca Ferguson", "Gael García Bernal", "Bill Skarsgård"],
    genres: ["Mystery", "Supernatural", "Thriller"],
    moodTags: ["eerie", "hypnotic", "lush", "enigmatic"],
    durationMinutes: 129,
    rating: "PG-13",
    releaseDate: "2026-11-18",
    posterUrl: "/posters/emerald-solstice.svg",
    backdropUrl: "/backdrops/emerald-solstice.svg",
    trailerUrl: "cineva://reel/emerald-solstice",
    accentColor: "#34D399",
    secondaryColor: "#062C22",
    imdbScore: 7.9,
    featured: false,
    motif: "prism",
  },
  {
    slug: "silver-overture",
    title: "Silver Overture",
    tagline: "One night at the Palais Garnier changes everything.",
    synopsis:
      "Hours before an opening-night gala, a rehearsal pianist steps in for a missing conductor and must unite a fractured orchestra before the curtain rises.",
    director: "Élodie Laurent",
    cast: ["Adèle Haenel", "Tahar Rahim", "Isabelle Huppert"],
    genres: ["Music", "Drama"],
    moodTags: ["passionate", "uplifting", "elegant", "classical"],
    durationMinutes: 118,
    rating: "PG-13",
    releaseDate: "2026-11-27",
    posterUrl: "/posters/silver-overture.svg",
    backdropUrl: "/backdrops/silver-overture.svg",
    trailerUrl: "cineva://reel/silver-overture",
    accentColor: "#CBD5E1",
    secondaryColor: "#1E293B",
    imdbScore: 8.4,
    featured: false,
    motif: "spire",
  },
  {
    slug: "parallel-echo",
    title: "Parallel Echo",
    tagline: "Two lives, separated by a single missed train.",
    synopsis:
      "A split-timeline portrait following an architect in Vienna and Chicago as she traces the cascading consequences of a split-second choice made on a winter platform.",
    director: "Elena Rostova",
    cast: ["Greta Lee", "Paul Mescal", "Franz Rogowski"],
    genres: ["Romance", "Sci-Fi", "Drama"],
    moodTags: ["thoughtful", "emotional", "sharp", "intimate"],
    durationMinutes: 121,
    rating: "PG-13",
    releaseDate: "2026-12-08",
    posterUrl: "/posters/parallel-echo.svg",
    backdropUrl: "/backdrops/parallel-echo.svg",
    trailerUrl: "cineva://reel/parallel-echo",
    accentColor: "#F472B6",
    secondaryColor: "#1F1638",
    imdbScore: 8.0,
    featured: false,
    motif: "pulse",
  },
];

export interface CinemaSeed {
  slug: string;
  name: string;
  city: string;
  address: string;
}

export const CINEMAS_SEED: CinemaSeed[] = [
  {
    slug: "cineva-lumiere-grand",
    name: "CINEVA Lumière Grand",
    city: "New York",
    address: "420 West 42nd St, Midtown Manhattan",
  },
  {
    slug: "cineva-elysium-dome",
    name: "CINEVA Elysium Dome",
    city: "Los Angeles",
    address: "8150 Sunset Blvd, West Hollywood",
  },
  {
    slug: "cineva-solaris-pavilion",
    name: "CINEVA Solaris Pavilion",
    city: "London",
    address: "18 Belvedere Rd, Southbank",
  },
];

export interface SeatSpec {
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: "STANDARD" | "PREMIUM" | "VIP";
  posX: number;
  posY: number;
  posZ: number;
  isAisle: boolean;
  isCouple: boolean;
}

export interface ScreenSeed {
  cinemaSlug: string;
  name: string;
  format: string;
  seatLayout: {
    rows: string[];
    columns: number;
    aisleAfterCols: number[];
    curvature: number;
    screenWidth: number;
    layoutStyle: string;
  };
  seats: SeatSpec[];
}

export function generateAuditoriumSeats(config: {
  rows: string[];
  cols: number;
  aisleAfterCols: number[];
  curvature: number;
  rowSpacing: number;
  colSpacing: number;
  tierByRow: (rowIdx: number, colNum: number) => "STANDARD" | "PREMIUM" | "VIP";
  coupleRows?: string[];
  balconyStartRowIdx?: number;
}): SeatSpec[] {
  const seats: SeatSpec[] = [];
  const totalWidth =
    (config.cols - 1) * config.colSpacing + config.aisleAfterCols.length * 1.1;

  config.rows.forEach((rowLabel, rowIdx) => {
    const isBalcony =
      config.balconyStartRowIdx !== undefined &&
      rowIdx >= config.balconyStartRowIdx;
    const baseZ = rowIdx * config.rowSpacing + (isBalcony ? 1.8 : 0);
    const baseY = rowIdx * 0.42 + (isBalcony ? 1.2 : 0);

    for (let col = 1; col <= config.cols; col++) {
      const aislesPassed = config.aisleAfterCols.filter((a) => col > a).length;
      const rawX =
        (col - 1) * config.colSpacing + aislesPassed * 1.1 - totalWidth / 2;
      const curveOffsetZ =
        config.curvature * Math.pow(rawX / (totalWidth / 2 || 1), 2) * 1.4;
      const isAisle =
        config.aisleAfterCols.includes(col) ||
        config.aisleAfterCols.includes(col - 1) ||
        col === 1 ||
        col === config.cols;
      const isCouple = Boolean(config.coupleRows?.includes(rowLabel));
      const tier = config.tierByRow(rowIdx, col);

      seats.push({
        rowLabel,
        seatNumber: col,
        seatCode: `${rowLabel}${col}`,
        tier,
        posX: Number(rawX.toFixed(2)),
        posY: Number(baseY.toFixed(2)),
        posZ: Number((baseZ - curveOffsetZ).toFixed(2)),
        isAisle,
        isCouple,
      });
    }
  });

  return seats;
}

export const SCREENS_SEED: ScreenSeed[] = [
  {
    cinemaSlug: "cineva-lumiere-grand",
    name: "Lumière IMAX Laser",
    format: "IMAX",
    seatLayout: {
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      columns: 14,
      aisleAfterCols: [7],
      curvature: 1.2,
      screenWidth: 20,
      layoutStyle: "curved-imax",
    },
    seats: generateAuditoriumSeats({
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      cols: 14,
      aisleAfterCols: [7],
      curvature: 1.2,
      rowSpacing: 1.45,
      colSpacing: 1.05,
      coupleRows: ["H"],
      tierByRow: (rowIdx, col) => {
        if (rowIdx >= 6) return "VIP";
        if (rowIdx >= 3 && rowIdx <= 5 && col >= 4 && col <= 11) return "PREMIUM";
        return "STANDARD";
      },
    }),
  },
  {
    cinemaSlug: "cineva-lumiere-grand",
    name: "Salon 35mm Vault",
    format: "35mm",
    seatLayout: {
      rows: ["A", "B", "C", "D", "E", "F"],
      columns: 10,
      aisleAfterCols: [5],
      curvature: 0.4,
      screenWidth: 13,
      layoutStyle: "intimate-salon",
    },
    seats: generateAuditoriumSeats({
      rows: ["A", "B", "C", "D", "E", "F"],
      cols: 10,
      aisleAfterCols: [5],
      curvature: 0.4,
      rowSpacing: 1.5,
      colSpacing: 1.1,
      coupleRows: ["F"],
      tierByRow: (rowIdx) => {
        if (rowIdx === 5) return "VIP";
        if (rowIdx >= 3) return "PREMIUM";
        return "STANDARD";
      },
    }),
  },
  {
    cinemaSlug: "cineva-elysium-dome",
    name: "Elysium Dolby Atmos",
    format: "Dolby Atmos",
    seatLayout: {
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      columns: 12,
      aisleAfterCols: [2, 10],
      curvature: 0.9,
      screenWidth: 18,
      layoutStyle: "twin-aisle-atmos",
    },
    seats: generateAuditoriumSeats({
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      cols: 12,
      aisleAfterCols: [2, 10],
      curvature: 0.9,
      rowSpacing: 1.45,
      colSpacing: 1.08,
      coupleRows: ["G", "H"],
      tierByRow: (rowIdx, col) => {
        if (rowIdx >= 6 && col >= 3 && col <= 10) return "VIP";
        if (rowIdx >= 3 && col >= 3 && col <= 10) return "PREMIUM";
        return "STANDARD";
      },
    }),
  },
  {
    cinemaSlug: "cineva-solaris-pavilion",
    name: "Solaris Panorama 4K",
    format: "2D",
    seatLayout: {
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      columns: 10,
      aisleAfterCols: [3, 7],
      curvature: 0.65,
      screenWidth: 15,
      layoutStyle: "orchestra-balcony",
    },
    seats: generateAuditoriumSeats({
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      cols: 10,
      aisleAfterCols: [3, 7],
      curvature: 0.65,
      rowSpacing: 1.4,
      colSpacing: 1.1,
      balconyStartRowIdx: 5,
      coupleRows: ["H"],
      tierByRow: (rowIdx) => {
        if (rowIdx >= 6) return "VIP";
        if (rowIdx === 5) return "PREMIUM";
        return "STANDARD";
      },
    }),
  },
];
