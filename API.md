# PixelMusic API

Base URL: your server origin. JSON unless noted. Errors: `{ "error": "..." }` with HTTP 400 (bad input), 404 (not found), or 502 (upstream failed).

| Method | Route | Description | Params |
|---|---|---|---|
| GET | `/healthz` | Health check | — |
| GET | `/api/health` | Health check (alias) | — |
| GET | `/api/music/search` | Search songs, albums, artists | `q` (required), `limit` (default 30), `source` (`tidal`\|`ytm`) |
| GET | `/api/music/browse` | Browse rows + popular albums | — |
| GET | `/api/music/card` | **Cover card only** — `{name, artist, cover}` for one track | `q`, or `title` + optional `artist`; optional `source` (`tidal`\|`ytm`) |
| GET | `/api/music/list` | **List of cover cards** — `{type, count, items:[{name, artist, cover}]}` | `type` (`hits`\|`pop`\|`hiphop`\|`indie`\|`rock`\|`rnb`\|`latin`\|`electronic`\|`kpop`\|`chill`\|`albums`, aliases `trending`/`popular` → `hits`) or `q` to search; `limit` (1–50, default 20), optional `source` |
| GET | `/api/music/album/:id` | Album details + tracks | Tidal album id |
| GET | `/api/music/artist/:id` | Artist, top tracks, albums | Tidal artist id |
| GET | `/api/music/album/:id/similar` | Similar albums | Tidal album id |
| GET | `/api/music/artist/:id/similar` | Similar artists | Tidal artist id |
| GET | `/api/music/lookup/album` | Find album id by name | `artist`, `title` (required) |
| GET | `/api/music/lookup/artist` | Find artist id by name | `name` (required) |
| GET | `/api/music/stream` | Audio stream, supports HTTP Range (206) | `id`, `title`, `artist`, `duration`, optional `source`, `isrc`, `quality` |
| GET | `/api/music/track` | Track/stream lookup JSON | same as stream |
| GET | `/api/music/manifest` | Manifest JSON | same as stream |
| GET | `/api/music/art` | Artwork proxy with disk cache | `u` = image URL |
| GET | `/api/music/ytm/audio/:id` | YouTube Music audio by video id | video id |
| GET | `/api/music/source` | Current source, latencies, configured flags | — |
| POST | `/api/music/ping` | Re-ping sources | — |
| POST | `/api/music/prefetch` | Warm stream cache before play (202, background) | JSON `{tracks:[{id,title,artist,duration,source?,isrc?}]}` max 5 |
| GET | `/api/music/ranking` | **Global ranking** — top songs/artists/listeners for everyone | `period` (`today`\|`week`\|`all`, default `all`), `limit` (1–100) |
| POST | `/api/music/play` | Report a play to the ranking | JSON `{title, artist, cover?, listener?}` |
| POST | `/api/music/rooms` | Create listening room (play with friends) | JSON `{name}` → `{code, memberId, hostToken, state, members}` |
| POST | `/api/music/rooms/:code/join` | Join room by code | JSON `{name}` → `{code, memberId, state, members, chat}` |
| GET | `/api/music/rooms/:code` | Poll room state/presence/chat (heartbeat) | `memberId` |
| POST | `/api/music/rooms/:code/state` | Host playback control | JSON `{hostToken, track, playing, position, queue, qIndex}` |
| POST | `/api/music/rooms/:code/chat` | Room chat message | JSON `{memberId, text}` |
| POST | `/api/music/rooms/:code/leave` | Leave room | JSON `{memberId}` |

## Examples

```bash
curl "/api/music/search?q=alfaaz&limit=10"
curl "/api/music/browse"
curl "/api/music/card?q=alfaaz"
curl "/api/music/card?title=Alfaaz&artist=Hamza%20Malik"
curl "/api/music/list?type=hits&limit=10"
curl "/api/music/list?q=alfaaz&limit=5"
curl "/api/music/ranking?period=week&limit=10"
curl -X POST "/api/music/play" -H 'content-type: application/json' -d '{"title":"Alfaaz","artist":"Hamza Malik","listener":"Ranjan"}'
curl -X POST "/api/music/prefetch" -H 'content-type: application/json' -d '{"tracks":[{"id":"123","title":"Alfaaz","artist":"Hamza Malik","duration":184}]}'
curl -X POST "/api/music/rooms" -H 'content-type: application/json' -d '{"name":"Host"}'
curl -X POST "/api/music/rooms/ABC123/join" -H 'content-type: application/json' -d '{"name":"Friend"}'
curl "/api/music/rooms/ABC123?memberId=MEMBER_ID"
curl -H "Range: bytes=0-1023" "/api/music/stream?id=123&title=Alfaaz&artist=Hamza%20Malik&duration=184"
```

```js
const r = await fetch('/api/music/search?q=alfaaz');
const { items, albums, artists } = await r.json();
```

Cover card object (card/list routes, minimal by design): `{ name, artist, cover }`

Track object: `{ id, title, artist, artistId?, album?, albumId?, artwork, duration, explicit?, isrc?, source? }`
Album object: `{ id, title, cover, artist: {id, name}, releaseDate?, numberOfTracks? }`
Artist object: `{ id, name, picture }`

Notes: first play of a track can take ~30s while yt-dlp downloads it to cache; cached plays are instant. Use `/api/music/prefetch` on hover / for the next track to warm the cache before the click.
Ranking counts web plays, API stream plays (send `listener` query param or `x-listener` header to be named; otherwise counted as "API"), and card/list API hits (`apiHits`). Persisted in `data/ranking.json`; no IPs stored.
Rooms are in-memory, expire after 30 min idle, host-only playback control via `hostToken`; guests poll `GET /api/music/rooms/:code` (~1.5s) and sync position from `state.position`.
Errors always return the real message: `{ "error": "...", "detail": "..." }`. Search/browse responses carry `cache-control` headers.
