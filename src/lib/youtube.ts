// Les liens YouTube des vidéos de règles — logique pure.
//
// On accepte ce qu'on copie d'ordinaire depuis YouTube : une vidéo
// (youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…, /live/…), une
// playlist (youtube.com/playlist?list=…), ou une vidéo vue dans une
// playlist (watch?v=…&list=…). Tout le reste est refusé.
//
// La lecture passe par youtube-nocookie.com, le domaine « confidentialité
// renforcée » de YouTube : pas de cookie tant qu'on ne lance pas la vidéo.

export type YoutubeRef = {
  /** Identifiant d'une vidéo (11 caractères). */
  videoId: string | null;
  /** Identifiant d'une playlist. */
  listId: string | null;
};

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const LIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
]);

/** Lit un lien YouTube. null si ce n'est ni une vidéo ni une playlist. */
export function parseYoutubeUrl(input: string): YoutubeRef | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!HOSTS.has(url.hostname)) return null;

  let videoId: string | null = null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (url.hostname === "youtu.be") {
    videoId = parts[0] ?? null;
  } else if (parts[0] === "watch") {
    videoId = url.searchParams.get("v");
  } else if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) {
    videoId = parts[1] ?? null;
  }
  if (videoId === "videoseries") videoId = null;

  const listId = url.searchParams.get("list");
  const okVideo = videoId != null && VIDEO_ID.test(videoId);
  const okList = listId != null && LIST_ID.test(listId);
  if (!okVideo && !okList) return null;
  return { videoId: okVideo ? videoId : null, listId: okList ? listId : null };
}

/** L'adresse du lecteur intégré, lancé tout de suite (on vient de toucher). */
export function youtubeEmbedUrl(ref: YoutubeRef): string {
  const params = new URLSearchParams({ autoplay: "1", rel: "0" });
  if (ref.listId) params.set("list", ref.listId);
  const path = ref.videoId ?? "videoseries";
  return `https://www.youtube-nocookie.com/embed/${path}?${params}`;
}

/** L'adresse à ouvrir dans YouTube (l'appli, au téléphone). */
export function youtubeWatchUrl(ref: YoutubeRef): string {
  if (ref.videoId) {
    const list = ref.listId ? `&list=${ref.listId}` : "";
    return `https://www.youtube.com/watch?v=${ref.videoId}${list}`;
  }
  return `https://www.youtube.com/playlist?list=${ref.listId}`;
}

/** La recherche YouTube des règles d'un jeu, en français. */
export function youtubeRulesSearchUrl(gameName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${gameName} règles du jeu`,
  )}`;
}
