import { promises as fsp } from "node:fs";
import path from "node:path";

// Global ranking: every play (web UI, API stream, card/list usage) is counted
// server-side and persisted to data/ranking.json so the leaderboard is the
// same for everyone. No IPs or account data are stored — only an optional
// display name the listener chose.
export interface RankTrack { title: string; artist: string; cover: string; plays: number; apiHits: number; days: Record<string, number> }
export interface RankArtist { name: string; cover: string; plays: number; days: Record<string, number> }
export interface RankListener { name: string; plays: number; days: Record<string, number> }
interface RankData {
  tracks: Record<string, RankTrack>;
  artists: Record<string, RankArtist>;
  listeners: Record<string, RankListener>;
  totalPlays: number;
  apiHits: number;
  updatedAt: string;
}

const file = path.join(process.cwd(), "data", "ranking.json");
let data: RankData = { tracks: {}, artists: {}, listeners: {}, totalPlays: 0, apiHits: 0, updatedAt: "" };
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = JSON.parse(await fsp.readFile(file, "utf8"));
    if (raw && typeof raw === "object") data = { ...data, ...raw };
  } catch { /* first run */ }
}
void load();

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try {
      await fsp.mkdir(path.dirname(file), { recursive: true });
      const tmp = file + ".tmp";
      await fsp.writeFile(tmp, JSON.stringify(data));
      await fsp.rename(tmp, file);
    } catch (e) { console.warn("[ranking] save failed:", e instanceof Error ? e.message : e); }
  }, 400);
}

const day = () => new Date().toISOString().slice(0, 10);
const clean = (s: unknown, max = 120) => String(s ?? "").trim().slice(0, max);
const tkey = (title: string, artist: string) => (title + "|" + artist).toLowerCase();

export function recordPlay(input: { title?: string; artist?: string; cover?: string; listener?: string; via?: string }) {
  const title = clean(input.title), artist = clean(input.artist) || "Unknown artist";
  if (!title) return;
  const d = day();
  const k = tkey(title, artist);
  const t = data.tracks[k] ??= { title, artist, cover: "", plays: 0, apiHits: 0, days: {} };
  t.plays++; t.days[d] = (t.days[d] || 0) + 1;
  if (input.cover) t.cover = clean(input.cover, 500);
  const a = data.artists[artist.toLowerCase()] ??= { name: artist, cover: "", plays: 0, days: {} };
  a.plays++; a.days[d] = (a.days[d] || 0) + 1;
  if (input.cover) a.cover = clean(input.cover, 500); else if (!a.cover && t.cover) a.cover = t.cover;
  const listener = clean(input.listener, 40);
  if (listener) {
    const l = data.listeners[listener.toLowerCase()] ??= { name: listener, plays: 0, days: {} };
    l.plays++; l.days[d] = (l.days[d] || 0) + 1;
  }
  data.totalPlays++;
  data.updatedAt = new Date().toISOString();
  save();
}

// Card/list API usage counts toward the song's apiHits (and the global total),
// without pretending it was a full play.
export function recordApiHit(input: { title?: string; artist?: string; cover?: string }) {
  const title = clean(input.title), artist = clean(input.artist) || "Unknown artist";
  data.apiHits++;
  if (title) {
    const k = tkey(title, artist);
    const t = data.tracks[k] ??= { title, artist, cover: "", plays: 0, apiHits: 0, days: {} };
    t.apiHits++;
    if (input.cover && !t.cover) t.cover = clean(input.cover, 500);
  }
  data.updatedAt = new Date().toISOString();
  save();
}

function periodCount(days: Record<string, number>, period: string): number {
  if (period === "all") return Object.values(days).reduce((a, b) => a + b, 0);
  const now = Date.now();
  const span = period === "today" ? 1 : 7;
  let n = 0;
  for (let i = 0; i < span; i++) n += days[new Date(now - i * 864e5).toISOString().slice(0, 10)] || 0;
  return n;
}

export async function ranking(periodRaw?: string, limitRaw?: string) {
  await load();
  const period = ["today", "week", "all"].includes(periodRaw ?? "") ? periodRaw! : "all";
  const limit = Math.min(Math.max(parseInt(limitRaw ?? "20") || 20, 1), 100);
  const score = (plays: number, days: Record<string, number>) => (period === "all" ? plays : periodCount(days, period));
  const songs = Object.values(data.tracks)
    .map((t) => ({ name: t.title, title: t.title, artist: t.artist, cover: t.cover, plays: score(t.plays, t.days), totalPlays: t.plays, apiHits: t.apiHits }))
    .filter((t) => t.plays > 0 || (period === "all" && t.apiHits > 0))
    .sort((a, b) => b.plays - a.plays || b.apiHits - a.apiHits).slice(0, limit)
    .map((t, i) => ({ rank: i + 1, ...t }));
  const artists = Object.values(data.artists)
    .map((a) => ({ name: a.name, cover: a.cover, plays: score(a.plays, a.days), totalPlays: a.plays }))
    .filter((a) => a.plays > 0).sort((a, b) => b.plays - a.plays).slice(0, limit)
    .map((a, i) => ({ rank: i + 1, ...a }));
  const listeners = Object.values(data.listeners)
    .map((l) => ({ name: l.name, plays: score(l.plays, l.days), totalPlays: l.plays }))
    .filter((l) => l.plays > 0).sort((a, b) => b.plays - a.plays).slice(0, limit)
    .map((l, i) => ({ rank: i + 1, ...l }));
  return { period, totalPlays: data.totalPlays, apiHits: data.apiHits, updatedAt: data.updatedAt, songs, artists, listeners };
}
