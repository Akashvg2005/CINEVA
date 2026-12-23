import { describe, expect, it } from "vitest";
import {
  extractYouTubeId,
  normalizeImdbInput,
  normalizeTrailerForStorage,
  parseTrailerUrl,
  resolveMovieImdbUrl,
} from "../src/lib/media-links";

describe("media-links helpers", () => {
  it("extracts YouTube IDs from standard, short, embed, and internal URLs", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=Way9Dexny3w")).toBe("Way9Dexny3w");
    expect(extractYouTubeId("https://youtu.be/Way9Dexny3w?t=30")).toBe("Way9Dexny3w");
    expect(extractYouTubeId("https://www.youtube.com/embed/Way9Dexny3w")).toBe("Way9Dexny3w");
    expect(extractYouTubeId("youtube://Way9Dexny3w")).toBe("Way9Dexny3w");
    expect(extractYouTubeId("https://example.com/video")).toBeNull();
  });

  it("parses trailer types accurately for modal playback", () => {
    const yt = parseTrailerUrl("https://youtu.be/Way9Dexny3w");
    expect(yt.kind).toBe("youtube");
    expect(yt.embedUrl).toContain("youtube.com/embed/Way9Dexny3w");
    expect(yt.thumbnailUrl).toContain("Way9Dexny3w");

    const vimeo = parseTrailerUrl("https://vimeo.com/123456789");
    expect(vimeo.kind).toBe("vimeo");
    expect(vimeo.embedUrl).toContain("player.vimeo.com/video/123456789");

    const mp4 = parseTrailerUrl("https://cdn.example.com/trailer.mp4");
    expect(mp4.kind).toBe("video");

    const none = parseTrailerUrl("cineva://reel/test");
    expect(none.kind).toBe("none");
  });

  it("normalizes trailer links for storage", () => {
    expect(
      normalizeTrailerForStorage("https://www.youtube.com/watch?v=Way9Dexny3w", "dune")
    ).toBe("youtube://Way9Dexny3w");
    expect(normalizeTrailerForStorage("", "dune")).toBe("cineva://reel/dune");
  });

  it("normalizes IMDb IDs and URLs", () => {
    expect(normalizeImdbInput("tt15239678")).toEqual({
      imdbId: "tt15239678",
      imdbUrl: "https://www.imdb.com/title/tt15239678/",
    });
    expect(
      normalizeImdbInput("https://www.imdb.com/title/tt15239678/?ref_=nv_sr_srsg_0")
    ).toEqual({
      imdbId: "tt15239678",
      imdbUrl: "https://www.imdb.com/title/tt15239678/",
    });
    expect(normalizeImdbInput("not-an-imdb-link")).toEqual({
      imdbId: null,
      imdbUrl: null,
    });
    expect(resolveMovieImdbUrl({ imdbId: "tt0816692" })).toBe(
      "https://www.imdb.com/title/tt0816692/"
    );
  });
});
