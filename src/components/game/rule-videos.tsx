// Les vidéos des règles d'un jeu, dans l'onglet « Règles ».
//
// Chaque vidéo est d'abord une simple carte (titre, bouton lecture) : rien
// n'est demandé à YouTube tant qu'on ne touche pas « Lire ». Au toucher,
// la carte devient le lecteur YouTube (domaine youtube-nocookie.com),
// lancé tout de suite. « Ouvrir dans YouTube » reste là pour l'appli du
// téléphone, plus confortable pour une longue playlist.
//
// Le propriétaire ajoute un lien et en retire (RuleVideosManager) ; les
// invités ne font que regarder (RuleVideoList).

"use client";

import { useState, useTransition } from "react";
import { ExternalLink, ListVideo, Loader2, Play, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_VIDEOS_PER_GAME } from "@/lib/validation/game-video";
import {
  parseYoutubeUrl,
  youtubeEmbedUrl,
  youtubeRulesSearchUrl,
  youtubeWatchUrl,
} from "@/lib/youtube";
import { cn } from "@/lib/utils";

export type RuleVideo = { id: string; url: string; title: string | null };

type ActionResult = { ok: true } | { ok: false; error: string };

/** Une vidéo : la carte, puis le lecteur une fois lancée. */
function VideoCard({
  video,
  index,
  onRemove,
  removing,
}: {
  video: RuleVideo;
  index: number;
  onRemove?: () => void;
  removing?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const ref = parseYoutubeUrl(video.url);
  if (!ref) return null;
  const isPlaylist = ref.videoId == null;
  const title = video.title ?? (isPlaylist ? "Playlist des règles" : `Vidéo des règles ${index + 1}`);

  return (
    <li className="overflow-hidden rounded-2xl border border-paper-edge bg-paper text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)]">
      <div className="relative aspect-video bg-paper-foreground">
        {playing ? (
          <iframe
            src={youtubeEmbedUrl(ref)}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-paper"
          >
            <span className="flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_4px_0_rgb(0_0_0/0.35)] transition-transform group-active:translate-y-1">
              <Play className="size-7 translate-x-0.5 fill-current" aria-hidden />
            </span>
            <span className="font-heading text-lg font-extrabold">
              {isPlaylist ? "Lire la playlist" : "Lire la vidéo"}
            </span>
            <span className="text-xs text-paper/70">
              YouTube ne se charge qu&apos;au toucher
            </span>
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 py-2.5">
        {isPlaylist ? (
          <ListVideo className="size-4 shrink-0 text-paper-accent" aria-hidden />
        ) : (
          <Play className="size-4 shrink-0 text-paper-accent" aria-hidden />
        )}
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>
        <a
          href={youtubeWatchUrl(ref)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ouvrir « ${title} » dans YouTube (nouvel onglet)`}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-paper-muted hover:text-paper-foreground"
        >
          YouTube
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            disabled={removing}
            aria-label={`Retirer « ${title} »`}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-paper-muted hover:bg-paper-tint hover:text-paper-foreground disabled:opacity-50"
          >
            {removing ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </button>
        ) : null}
      </div>
    </li>
  );
}

function SectionTitle() {
  return (
    <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
      <ListVideo className="size-4" />
      Règles en vidéo
    </h2>
  );
}

/** Lecture seule (invités). Rien si le jeu n'a pas de vidéo. */
export function RuleVideoList({ videos }: { videos: RuleVideo[] }) {
  if (videos.length === 0) return null;
  return (
    <section className="space-y-3">
      <SectionTitle />
      <ul className="grid gap-4 sm:grid-cols-2">
        {videos.map((v, i) => (
          <VideoCard key={v.id} video={v} index={i} />
        ))}
      </ul>
    </section>
  );
}

/** Le propriétaire : les vidéos, l'ajout d'un lien, la recherche YouTube. */
export function RuleVideosManager({
  gameId,
  gameName,
  videos,
  addAction,
  removeAction,
}: {
  gameId: string;
  gameName: string;
  videos: RuleVideo[];
  addAction: (input: { gameId: string; url: string; title: string }) => Promise<ActionResult>;
  removeAction: (videoId: string) => Promise<ActionResult>;
}) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(videos.length === 0);
  const [pending, startTransition] = useTransition();
  const [removingId, setRemovingId] = useState<string | null>(null);
  const full = videos.length >= MAX_VIDEOS_PER_GAME;
  const invalid = url.trim() !== "" && parseYoutubeUrl(url) === null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await addAction({ gameId, url, title });
      if (result.ok) {
        setUrl("");
        setTitle("");
        setOpen(false);
        toast.success("Vidéo ajoutée");
      } else {
        toast.error(result.error);
      }
    });
  }

  function remove(id: string) {
    setRemovingId(id);
    startTransition(async () => {
      const result = await removeAction(id);
      setRemovingId(null);
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <section className="space-y-3">
      <SectionTitle />
      {videos.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {videos.map((v, i) => (
            <VideoCard
              key={v.id}
              video={v}
              index={i}
              onRemove={() => remove(v.id)}
              removing={removingId === v.id}
            />
          ))}
        </ul>
      ) : null}

      {open && !full ? (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-2xl border border-dashed p-4"
          aria-label="Ajouter une vidéo des règles"
        >
          <div className="space-y-1.5">
            <Label htmlFor={`video-url-${gameId}`}>Lien YouTube</Label>
            <Input
              id={`video-url-${gameId}`}
              type="url"
              inputMode="url"
              required
              placeholder="https://youtu.be/… ou une playlist"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              aria-invalid={invalid || undefined}
              aria-describedby={`video-url-help-${gameId}`}
            />
            <p
              id={`video-url-help-${gameId}`}
              className={cn("text-xs", invalid ? "text-destructive" : "text-muted-foreground")}
            >
              {invalid
                ? "Ce n'est pas un lien de vidéo ou de playlist YouTube."
                : "Une vidéo, ou une playlist entière."}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`video-title-${gameId}`}>Titre (facultatif)</Label>
            <Input
              id={`video-title-${gameId}`}
              maxLength={60}
              placeholder="Explication en 10 minutes"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={pending || invalid || url.trim() === ""}>
              {pending ? <Loader2 className="animate-spin" /> : <Plus />}
              Ajouter la vidéo
            </Button>
            <a
              href={youtubeRulesSearchUrl(gameName)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              <Search />
              Chercher les règles en vidéo
            </a>
            {videos.length > 0 ? (
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Annuler
              </Button>
            ) : null}
          </div>
        </form>
      ) : !full ? (
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <Plus />
          Ajouter une vidéo
        </Button>
      ) : null}
    </section>
  );
}
