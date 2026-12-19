import { FastifyInstance, FastifyReply } from "fastify";
import { randomBytes } from "node:crypto";
import { ranking, recordPlay } from "../lib/ranking";

// Listening rooms (play with friends) + global ranking.
// Rooms are in-memory, no accounts: host creates a 6-char code, friends join
// with a display name, host controls playback state, guests poll every ~1.5s
// and sync. Presence = last poll time. Rooms expire after 30 min idle.
interface Member { id: string; name: string; host: boolean; lastSeen: number }
interface RoomState { track: any | null; playing: boolean; position: number; updatedAt: number; queue: any[]; qIndex: number }
interface Room { code: string; hostToken: string; members: Map<string, Member>; state: RoomState; chat: { name: string; text: string; at: number }[]; createdAt: number; touchedAt: number }
const rooms = new Map<string, Room>();
const ROOM_TTL = 30 * 60_000;

function err(reply: FastifyReply, code: number, error: string, detail?: string) {
  return reply.code(code).send(detail ? { error, detail } : { error });
}
const clean = (s: unknown, max = 60) => String(s ?? "").trim().slice(0, max);
function getRoom(code: string): Room | null {
  const room = rooms.get((code || "").toUpperCase());
  if (!room) return null;
  if (Date.now() - room.touchedAt > ROOM_TTL) { rooms.delete(room.code); return null; }
  return room;
}
function publicRoom(room: Room) {
  const now = Date.now();
  const members = [...room.members.values()]
    .filter((m) => now - m.lastSeen < 12_000)
    .map((m) => ({ id: m.id, name: m.name, host: m.host }));
  // Position the host's track should be at right now, so guests can seek.
  const s = room.state;
  const position = s.track && s.playing ? s.position + (now - s.updatedAt) / 1000 : s.position;
  return {
    code: room.code, members, memberCount: members.length,
    state: { track: s.track, playing: s.playing, position: Math.round(position * 10) / 10, queue: s.queue, qIndex: s.qIndex, updatedAt: s.updatedAt },
    chat: room.chat.slice(-50),
  };
}
setInterval(() => { for (const code of [...rooms.keys()]) getRoom(code); }, 60_000).unref?.();

export async function socialRoutes(fastify: FastifyInstance) {
  // ---- Ranking ----
  fastify.get("/api/music/ranking", async (req, reply) => {
    const { period, limit } = req.query as { period?: string; limit?: string };
    reply.header("cache-control", "no-store");
    return reply.send(await ranking(period, limit));
  });
  // UI (and API clients) report a play; listener is an optional display name.
  fastify.post("/api/music/play", async (req, reply) => {
    const b = (req.body ?? {}) as any;
    if (!clean(b.title)) return err(reply, 400, "title is required");
    recordPlay({ title: b.title, artist: b.artist, cover: b.cover, listener: b.listener, via: clean(b.via, 20) || "web" });
    return reply.send({ ok: true });
  });

  // ---- Rooms ----
  fastify.post("/api/music/rooms", async (req, reply) => {
    const name = clean((req.body as any)?.name, 40) || "Host";
    let code = "";
    do { code = randomBytes(3).toString("hex").toUpperCase(); } while (rooms.has(code));
    const hostToken = randomBytes(16).toString("hex");
    const memberId = randomBytes(8).toString("hex");
    const room: Room = {
      code, hostToken, createdAt: Date.now(), touchedAt: Date.now(),
      members: new Map([[memberId, { id: memberId, name, host: true, lastSeen: Date.now() }]]),
      state: { track: null, playing: false, position: 0, updatedAt: Date.now(), queue: [], qIndex: -1 },
      chat: [],
    };
    rooms.set(code, room);
    return reply.code(201).send({ ...publicRoom(room), memberId, hostToken, isHost: true });
  });

  fastify.post("/api/music/rooms/:code/join", async (req, reply) => {
    const room = getRoom((req.params as any).code);
    if (!room) return err(reply, 404, "Room not found — check the code (rooms expire after 30 minutes idle)");
    const name = clean((req.body as any)?.name, 40) || "Guest";
    const memberId = randomBytes(8).toString("hex");
    room.members.set(memberId, { id: memberId, name, host: false, lastSeen: Date.now() });
    room.touchedAt = Date.now();
    room.chat.push({ name: "System", text: name + " joined", at: Date.now() });
    return reply.send({ ...publicRoom(room), memberId, isHost: false });
  });

  // Poll = presence heartbeat + state sync.
  fastify.get("/api/music/rooms/:code", async (req, reply) => {
    const room = getRoom((req.params as any).code);
    if (!room) return err(reply, 404, "Room not found — it may have expired");
    const memberId = clean((req.query as any)?.memberId, 40);
    const m = room.members.get(memberId);
    if (m) { m.lastSeen = Date.now(); room.touchedAt = Date.now(); }
    reply.header("cache-control", "no-store");
    return reply.send(publicRoom(room));
  });

  // Host-only playback control.
  fastify.post("/api/music/rooms/:code/state", async (req, reply) => {
    const room = getRoom((req.params as any).code);
    if (!room) return err(reply, 404, "Room not found — it may have expired");
    const b = (req.body ?? {}) as any;
    if (b.hostToken !== room.hostToken) return err(reply, 403, "Only the host controls playback in this room");
    if ("track" in b) room.state.track = b.track ?? null;
    if ("playing" in b) room.state.playing = Boolean(b.playing);
    if ("position" in b) room.state.position = Math.max(0, Number(b.position) || 0);
    if (Array.isArray(b.queue)) room.state.queue = b.queue.slice(0, 100);
    if ("qIndex" in b) room.state.qIndex = Number(b.qIndex) || 0;
    room.state.updatedAt = Date.now();
    room.touchedAt = Date.now();
    const m = [...room.members.values()].find((x) => x.host);
    if (m) m.lastSeen = Date.now();
    return reply.send(publicRoom(room));
  });

  fastify.post("/api/music/rooms/:code/chat", async (req, reply) => {
    const room = getRoom((req.params as any).code);
    if (!room) return err(reply, 404, "Room not found — it may have expired");
    const b = (req.body ?? {}) as any;
    const member = room.members.get(clean(b.memberId, 40));
    if (!member) return err(reply, 403, "Join the room before chatting");
    const text = clean(b.text, 300);
    if (!text) return err(reply, 400, "text is required");
    member.lastSeen = Date.now(); room.touchedAt = Date.now();
    room.chat.push({ name: member.name, text, at: Date.now() });
    room.chat = room.chat.slice(-100);
    return reply.send(publicRoom(room));
  });

  fastify.post("/api/music/rooms/:code/leave", async (req, reply) => {
    const room = getRoom((req.params as any).code);
    if (!room) return reply.send({ ok: true });
    const memberId = clean((req.body as any)?.memberId, 40);
    const member = room.members.get(memberId);
    room.members.delete(memberId);
    if (member) room.chat.push({ name: "System", text: member.name + " left", at: Date.now() });
    if (room.members.size === 0) rooms.delete(room.code);
    return reply.send({ ok: true });
  });
}
