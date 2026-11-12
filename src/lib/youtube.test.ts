import { describe, expect, it } from "vitest";
import {
  parseYoutubeUrl,
  youtubeEmbedUrl,
  youtubeRulesSearchUrl,
  youtubeWatchUrl,
} from "./youtube";

const V = "dQw4w9WgXcQ";
const L = "PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG";

describe("parseYoutubeUrl", () => {
  it.each([
    [`https://www.youtube.com/watch?v=${V}`],
    [`https://youtu.be/${V}`],
    [`https://youtu.be/${V}?si=abc`],
    [`https://m.youtube.com/watch?v=${V}&t=42s`],
    [`https://www.youtube.com/shorts/${V}`],
    [`https://www.youtube.com/embed/${V}`],
    [`  https://www.youtube.com/live/${V}  `],
  ])("lit une vidéo : %s", (url) => {
    expect(parseYoutubeUrl(url)).toEqual({ videoId: V, listId: null });
  });

  it("lit une playlist", () => {
    expect(parseYoutubeUrl(`https://www.youtube.com/playlist?list=${L}`)).toEqual({
      videoId: null,
      listId: L,
    });
  });

  it("lit une vidéo vue dans une playlist", () => {
    expect(parseYoutubeUrl(`https://www.youtube.com/watch?v=${V}&list=${L}`)).toEqual({
      videoId: V,
      listId: L,
    });
  });

  it.each([
    ["pas une adresse"],
    [`https://vimeo.com/${V}`],
    [`https://www.youtube.com.evil.example/watch?v=${V}`],
    ["https://www.youtube.com/watch?v=trop-court"],
    ["https://www.youtube.com/@chaine"],
    [`javascript:alert(1)//youtube.com/watch?v=${V}`],
  ])("refuse : %s", (url) => {
    expect(parseYoutubeUrl(url)).toBeNull();
  });
});

describe("adresses", () => {
  it("lance une vidéo sur youtube-nocookie", () => {
    expect(youtubeEmbedUrl({ videoId: V, listId: null })).toBe(
      `https://www.youtube-nocookie.com/embed/${V}?autoplay=1&rel=0`,
    );
  });

  it("lance une playlist entière", () => {
    expect(youtubeEmbedUrl({ videoId: null, listId: L })).toBe(
      `https://www.youtube-nocookie.com/embed/videoseries?autoplay=1&rel=0&list=${L}`,
    );
  });

  it("ouvre la vidéo ou la playlist dans YouTube", () => {
    expect(youtubeWatchUrl({ videoId: V, listId: L })).toBe(
      `https://www.youtube.com/watch?v=${V}&list=${L}`,
    );
    expect(youtubeWatchUrl({ videoId: null, listId: L })).toBe(
      `https://www.youtube.com/playlist?list=${L}`,
    );
  });

  it("cherche les règles d'un jeu", () => {
    expect(youtubeRulesSearchUrl("Root")).toBe(
      "https://www.youtube.com/results?search_query=Root%20r%C3%A8gles%20du%20jeu",
    );
  });
});
