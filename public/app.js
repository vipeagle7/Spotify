const $=s=>document.querySelector(s), view=$('#view'), audio=$('#audio');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};
let liked=store.get('pm-liked',[]), playlists=store.get('pm-playlists',[]), recent=store.get('pm-recent',[]);
let queue=[], qIndex=-1, shuffle=false, repeat=0, historyStack=[], cache=new Map(), failures=0;

/* Lucide icons (inline SVG paths, lucide.dev, ISC license) */
const ICON_PATHS={
home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-8"/>',
file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
'chevron-left':'<path d="m15 18-6-6 6-6"/>',
x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
shuffle:'<path d="M2 18h4l10-12h4"/><path d="m18 4 2 2-2 2"/><path d="M2 6h4l2.5 3"/><path d="m13.5 15 2.5 3h4"/><path d="m18 16 2 2-2 2"/>',
'skip-back':'<polygon points="19 20 9 12 19 4 19 20" fill="currentColor" stroke="none"/><line x1="5" x2="5" y1="19" y2="5"/>',
'skip-forward':'<polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none"/><line x1="19" x2="19" y1="5" y2="19"/>',
play:'<polygon points="6 3 20 12 6 21 6 3" fill="currentColor" stroke="none"/>',
pause:'<rect x="5" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14.5" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/>',
repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
'repeat-1':'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>',
'list-music':'<path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/>',
volume:'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
'list-plus':'<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>',
trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
disc:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
palette:'<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
shuffle2:'<path d="M2 18h4l10-12h4"/><path d="m18 4 2 2-2 2"/><path d="M2 6h4l2.5 3"/><path d="m13.5 15 2.5 3h4"/><path d="m18 16 2 2-2 2"/>',
send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
copy:'<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
'log-out':'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
crown:'<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.735H5.81a1 1 0 0 1-.957-.735L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
zap:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
};
function icon(name,size=20){const fill=name==='heart-fill';const body=ICON_PATHS[fill?'heart':name]||'';
 return `<svg class="lucide-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon,el.closest('.nav')?22:20)});
const key=t=>String(t.id)+'|'+t.title+'|'+t.artist;
function toast(msg,err){const d=document.createElement('div');d.className='toast'+(err?' err':'');d.textContent=msg;$('#toasts').append(d);setTimeout(()=>d.remove(),err?9000:3600);d.title=msg}
async function api(path,opts){const noCache=opts&&opts.method&&opts.method!=='GET';if(!noCache&&cache.has(path))return cache.get(path);
 for(let a=0;a<2;a++){try{const r=await fetch(path,opts);const j=await r.json().catch(()=>null);
  if(!r.ok){const msg=(j&&(j.error||j.message))||('HTTP '+r.status);const det=j&&j.detail?' — '+j.detail:'';const e=new Error('HTTP '+r.status+': '+msg+det);e.status=r.status;throw e}
  if(!noCache)cache.set(path,j);return j}
 catch(e){if(e.status&&e.status<500)throw e;if(a===1)throw e;await new Promise(r=>setTimeout(r,400))}}}
function skeletons(n=6){return `<div class="row">${'<div class="skel"></div>'.repeat(n)}</div>`}
function errorBox(msg,retry){return `<div class="error-box"><h2>Error</h2><pre class="err-pre">${esc(msg)}</pre><button class="btn" onclick="${retry}">Retry</button></div>`}
function art(t){return t.artwork||t.cover||t.picture||''}
function card(t,type='track'){const img=art(t),title=t.title||t.name,sub=t.artist?.name||t.artist||'';
 return `<button class="card" data-card="${type}" data-id="${esc(t.id)}"><img loading="lazy" src="${esc(img)}" onerror="this.style.opacity=.25"><span class="play-fab">${icon('play',22)}</span><b>${esc(title)}</b><small>${esc(sub)}</small></button>`}
function trackRow(t,i,list){const isLiked=liked.some(x=>key(x)===key(t)),playing=queue[qIndex]&&key(queue[qIndex])===key(t);
 return `<div class="track ${playing?'playing':''}" data-track="${i}"><span class="idx">${playing?icon('music',16):i+1}</span><img loading="lazy" src="${esc(art(t))}"><span><b>${esc(t.title)}</b><small>${esc(t.artist)}${t.album?' • '+esc(t.album):''}</small></span><span class="acts"><button class="icon-btn ${isLiked?'on':''}" data-like="${i}" title="Like">${icon(isLiked?'heart-fill':'heart',18)}</button><button class="icon-btn" data-add="${i}" title="Add to playlist">${icon('list-plus',18)}</button></span><span class="dur">${fmt(t.duration)}</span></div>`}
function bindTracks(list){view.querySelectorAll('[data-track]').forEach(el=>{hoverPrefetch(el,()=>list[+el.dataset.track]);el.onclick=e=>{if(e.target.closest('[data-like],[data-add]'))return;playList(list,+el.dataset.track)}});
 view.querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>{toggleLike(list[+b.dataset.like]);renderCurrent(false)});
 view.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addToPlaylistModal(list[+b.dataset.add]))}
function bindCards(tracks,albums,artists){view.querySelectorAll('[data-card]').forEach(el=>{if(el.dataset.card==='track')hoverPrefetch(el,()=>tracks.find(t=>String(t.id)===el.dataset.id));el.onclick=()=>{const id=el.dataset.id;
 if(el.dataset.card==='album')openAlbum(id);else if(el.dataset.card==='artist')openArtist(id);
 else{const i=tracks.findIndex(t=>String(t.id)===id);if(i>=0)playList(tracks,i)}}})}
let currentRender=null;function renderCurrent(push=true){if(currentRender)currentRender(push)}
async function home(push=true){currentRender=home;setNav('home');if(push)historyStack.push(home);
 const h=new Date().getHours(),g=h<12?'Good morning':h<18?'Good afternoon':'Good evening';
 view.innerHTML=`<h1>${g}</h1>${recent.length?`<div class="quick">${recent.slice(0,6).map(t=>`<button class="quick-card" data-recent="${esc(key(t))}"><img src="${esc(art(t))}">${esc(t.title)}</button>`).join('')}</div>`:''}<div id="homeRows">${skeletons()}</div>`;
 view.querySelectorAll('[data-recent]').forEach(b=>b.onclick=()=>{const t=recent.find(x=>key(x)===b.dataset.recent);if(t)playList([t],0)});
 try{const b=await api('/api/music/browse');const rows=b.rows||{};let html='',allTracks=[];
  if(b.albums?.length)html+=`<h2>Popular albums</h2><div class="row">${b.albums.map(a=>card(a,'album')).join('')}</div>`;
  for(const[name,items]of Object.entries(rows)){if(!items?.length)continue;allTracks.push(...items);
   html+=`<h2>${esc(name)}</h2><div class="row">${items.map(t=>card(t)).join('')}</div>`}
  $('#homeRows').innerHTML=html||errorBox('No browse data returned.','home(false)');
  bindCards(allTracks,b.albums,[])}
 catch(e){$('#homeRows').innerHTML=errorBox('Could not load browse: '+e.message,'home(false)')}}
async function search(q,push=true){currentRender=()=>search(q,false);setNav('search');if(push)historyStack.push(()=>search(q,false));
 if(!q){view.innerHTML=`<h1>Search</h1><p style="color:#a7a7a7">Search songs, albums and artists above.</p>`;return}
 view.innerHTML=`<h1>Results for “${esc(q)}”</h1>${skeletons()}`;
 try{const r=await api('/api/music/search?q='+encodeURIComponent(q)+'&limit=30');
  let html='';if(r.items?.length)html+=`<h2>Songs</h2>${r.items.map((t,i)=>trackRow(t,i,r.items)).join('')}`;
  if(r.albums?.length)html+=`<h2>Albums</h2><div class="row">${r.albums.map(a=>card(a,'album')).join('')}</div>`;
  if(r.artists?.length)html+=`<h2>Artists</h2><div class="row">${r.artists.map(a=>card(a,'artist')).join('')}</div>`;
  view.innerHTML=`<h1>Results for “${esc(q)}”</h1>`+(html||`<div class="empty"><h2>No results</h2><p>Try another search.</p></div>`);
  bindTracks(r.items||[]);bindCards(r.items||[],r.albums,r.artists)}
 catch(e){view.innerHTML=errorBox('Search failed: '+e.message,`search(${JSON.stringify(q)},false)`)}}
async function openAlbum(id,push=true){currentRender=()=>openAlbum(id,false);if(push)historyStack.push(()=>openAlbum(id,false));
 view.innerHTML=skeletons(3);
 try{const r=await api('/api/music/album/'+encodeURIComponent(id));const a=r.album,tracks=r.tracks||[];
  view.innerHTML=`<div class="hero"><img src="${esc(a.cover)}"><div><small>ALBUM</small><h1>${esc(a.title)}</h1><p class="sub">${esc(a.artist?.name||'')} • ${tracks.length} songs</p><button class="big-play" id="playAll" title="Play">${icon('play',26)}</button> <button class="btn ghost" id="saveAlbum">Save as playlist</button></div></div>${tracks.map((t,i)=>trackRow(t,i,tracks)).join('')}`;
  bindTracks(tracks);$('#playAll').onclick=()=>tracks.length&&playList(tracks,0);
  $('#saveAlbum').onclick=()=>{playlists.unshift({id:Date.now(),name:a.title,cover:a.cover,tracks});saveLib();toast('Saved as playlist')}}
 catch(e){view.innerHTML=errorBox('Album failed: '+e.message,`openAlbum(${JSON.stringify(id)},false)`)}}
async function openArtist(id,push=true){currentRender=()=>openArtist(id,false);if(push)historyStack.push(()=>openArtist(id,false));
 view.innerHTML=skeletons(3);
 try{const r=await api('/api/music/artist/'+encodeURIComponent(id));const a=r.artist||r,tracks=r.tracks||r.topTracks||[],albums=r.albums||[];
  view.innerHTML=`<div class="hero"><img src="${esc(a.picture||a.cover||'')}" style="border-radius:50%"><div><small>ARTIST</small><h1>${esc(a.name||'Artist')}</h1><button class="big-play" id="playAll" title="Play">${icon('play',26)}</button></div></div>${tracks.length?`<h2>Popular</h2>${tracks.map((t,i)=>trackRow(t,i,tracks)).join('')}`:''}${albums.length?`<h2>Discography</h2><div class="row">${albums.map(x=>card(x,'album')).join('')}</div>`:''}`;
  bindTracks(tracks);bindCards(tracks,albums,[]);const p=$('#playAll');if(p)p.onclick=()=>tracks.length&&playList(tracks,0)}
 catch(e){view.innerHTML=errorBox('Artist failed: '+e.message,`openArtist(${JSON.stringify(id)},false)`)}}
function collectionPage(title,cover,tracks,plId){currentRender=()=>collectionPage(title,cover,tracks,plId);
 view.innerHTML=`<div class="hero"><img src="${esc(cover)}"><div><small>PLAYLIST</small><h1>${esc(title)}</h1><p class="sub">${tracks.length} songs</p>${tracks.length?'<button class="big-play" id="playAll" title="Play">'+icon('play',26)+'</button>':''} ${plId?'<button class="btn ghost" id="makeCover">'+icon('palette',16)+' Make cover</button> <button class="btn ghost" id="delPl">Delete playlist</button>':''}</div></div>${tracks.length?tracks.map((t,i)=>trackRow(t,i,tracks)).join(''):'<div class="empty"><h2>Nothing here yet</h2><p>Like songs or add them to a playlist.</p></div>'}`;
 bindTracks(tracks);const p=$('#playAll');if(p)p.onclick=()=>playList(tracks,0);
 const mc=$('#makeCover');if(mc)mc.onclick=()=>coverMaker(plId,title);
 const d=$('#delPl');if(d)d.onclick=()=>{playlists=playlists.filter(x=>x.id!==plId);saveLib();home()}}
function docs(){currentRender=docs;setNav('docs');historyStack.push(docs);
 const rows=[['GET','/healthz','Health check','—'],['GET','/api/music/search?q=&limit=&source=','Search songs/albums/artists','q, limit, source=tidal|ytm'],['GET','/api/music/browse','Browse rows + albums','—'],['GET','/api/music/album/:id','Album + tracks','Tidal id'],['GET','/api/music/artist/:id','Artist, tracks, albums','Tidal id'],['GET','/api/music/album/:id/similar','Similar albums','Tidal id'],['GET','/api/music/artist/:id/similar','Similar artists','Tidal id'],['GET','/api/music/lookup/album?artist=&title=','Find album id by name','artist, title'],['GET','/api/music/lookup/artist?name=','Find artist id by name','name'],['GET','/api/music/stream?id=&source=&title=&artist=&duration=','Audio stream (range)','id, title, artist, duration'],['GET','/api/music/track','Track lookup JSON','same as stream'],['GET','/api/music/manifest','Manifest JSON','same as stream'],['GET','/api/music/art?u=','Artwork proxy/cache','u=image url'],['GET','/api/music/ytm/audio/:id','YouTube Music audio','video id'],['GET','/api/music/source','Source status/latencies','—'],['GET','/api/music/card?q=','Cover card only: name, artist, cover','q or title+artist, source'],['GET','/api/music/list?type=&q=&limit=','List of cover cards','type=hits|pop|hiphop|indie|rock|rnb|latin|electronic|kpop|chill|albums, or q=search'],['POST','/api/music/ping','Ping sources','—'],['POST','/api/music/prefetch','Warm stream cache before play','{tracks:[{id,title,artist,duration}]}'],['GET','/api/music/ranking?period=&limit=','Global ranking: songs/artists/listeners','period=today|week|all, limit'],['POST','/api/music/play','Report a play to ranking','{title,artist,cover,listener}'],['POST','/api/music/rooms','Create listening room','{name}'],['POST','/api/music/rooms/:code/join','Join room by code','{name}'],['GET','/api/music/rooms/:code?memberId=','Poll room state/presence/chat','memberId'],['POST','/api/music/rooms/:code/state','Host playback control','{hostToken,track,playing,position,queue,qIndex}'],['POST','/api/music/rooms/:code/chat','Room chat','{memberId,text}'],['POST','/api/music/rooms/:code/leave','Leave room','{memberId}']];
 view.innerHTML=`<h1>API Documentation</h1><p style="color:#a7a7a7">Base URL: this server. JSON responses. Errors: <code>{error}</code> with 400/404/502.</p><table><tr><th>Method</th><th>Route</th><th>Description</th><th>Params</th></tr>${rows.map(r=>`<tr><td><code>${r[0]}</code></td><td><code>${esc(r[1])}</code></td><td>${r[2]}</td><td>${esc(r[3])}</td></tr>`).join('')}</table><h2>Example</h2><pre>curl "/api/music/search?q=alfaaz&limit=10"</pre><pre>curl "/api/music/card?q=alfaaz"</pre><pre>curl "/api/music/list?type=hits&limit=10"</pre><pre>fetch('/api/music/browse').then(r=>r.json())</pre><pre>curl "/api/music/ranking?period=week&limit=10"</pre><pre>curl -X POST "/api/music/rooms" -H 'content-type: application/json' -d '{"name":"Host"}'</pre>`}

/* Listening stats (localStorage) */
let stats=store.get('pm-stats',{seconds:0,plays:0,tracks:{},artists:{}});
let statsSaveAt=0;
function saveStats(force){const now=Date.now();if(!force&&now-statsSaveAt<5000)return;statsSaveAt=now;store.set('pm-stats',stats)}
function statTrack(t){const k=key(t);if(!stats.tracks[k])stats.tracks[k]={title:t.title,artist:t.artist,cover:art(t),seconds:0,plays:0};
 const a=t.artist||'Unknown';if(!stats.artists[a])stats.artists[a]={name:a,cover:art(t),seconds:0,plays:0};
 return[stats.tracks[k],stats.artists[a]]}
function recordPlay(t){if(!t)return;const[tr,ar]=statTrack(t);stats.plays++;tr.plays++;ar.plays++;tr.cover=art(t)||tr.cover;ar.cover=art(t)||ar.cover;saveStats(true)}
function recordSeconds(t,secs){if(!t||!(secs>0))return;const[tr,ar]=statTrack(t);stats.seconds+=secs;tr.seconds+=secs;ar.seconds+=secs;saveStats(false)}
let lastTick=null;
setInterval(()=>{const t=queue[qIndex];const now=Date.now();
 if(t&&!audio.paused&&!audio.ended&&audio.readyState>2){if(lastTick)recordSeconds(t,Math.min((now-lastTick)/1000,2));lastTick=now}
 else lastTick=null},1000);
audio.addEventListener('pause',()=>saveStats(true));
window.addEventListener('beforeunload',()=>saveStats(true));
function fmtMinutes(secs){const m=Math.floor(secs/60);if(m<60)return m+' min';return Math.floor(m/60)+'h '+(m%60)+'m'}
function statsPage(push=true){currentRender=()=>statsPage(false);setNav('stats');if(push)historyStack.push(()=>statsPage(false));
 const topSongs=Object.values(stats.tracks).sort((a,b)=>b.seconds-a.seconds||b.plays-a.plays).slice(0,10);
 const topArtists=Object.values(stats.artists).sort((a,b)=>b.seconds-a.seconds||b.plays-a.plays).slice(0,10);
 const top=topArtists[0],maxSong=topSongs[0]?.seconds||1,maxArtist=topArtists[0]?.seconds||1;
 const statCard=(ic,label,value,sub)=>`<div class="stat-card"><span class="stat-ic">${icon(ic,22)}</span><small>${label}</small><b>${value}</b><span>${sub}</span></div>`;
 view.innerHTML=`<h1>Your Stats</h1>
 <div class="stats-grid">
  ${statCard('clock','Minutes listened',Math.floor(stats.seconds/60),fmtMinutes(stats.seconds)+' total')}
  ${statCard('play','Total plays',stats.plays,'songs started')}
  ${statCard('users','Artists explored',Object.keys(stats.artists).length,'different artists')}
  ${statCard('disc','Songs explored',Object.keys(stats.tracks).length,'different songs')}
 </div>
 ${top?`<div class="top-artist"><img src="${esc(top.cover)}" onerror="this.style.opacity=.25"><div><small>${icon('trophy',14)} TOP ARTIST</small><h2>${esc(top.name)}</h2><p>${fmtMinutes(top.seconds)} listened • ${top.plays} plays</p></div></div>`:''}
 ${topSongs.length?`<h2>Top songs</h2>${topSongs.map((t,i)=>`<div class="track stat-row"><span class="idx">${i+1}</span><img loading="lazy" src="${esc(t.cover)}"><span><b>${esc(t.title)}</b><small>${esc(t.artist)}</small><span class="stat-bar"><i style="width:${Math.max(4,t.seconds/maxSong*100)}%"></i></span></span><span class="stat-meta">${fmtMinutes(t.seconds)}<small>${t.plays} plays</small></span></div>`).join('')}`:'<div class="empty"><h2>No listening yet</h2><p>Play a song and your minutes, top artist and top songs will show up here.</p></div>'}
 ${topArtists.length?`<h2>Top artists</h2>${topArtists.map((a,i)=>`<div class="track stat-row"><span class="idx">${i+1}</span><img loading="lazy" src="${esc(a.cover)}" style="border-radius:50%"><span><b>${esc(a.name)}</b><span class="stat-bar"><i style="width:${Math.max(4,a.seconds/maxArtist*100)}%"></i></span></span><span class="stat-meta">${fmtMinutes(a.seconds)}<small>${a.plays} plays</small></span></div>`).join('')}`:''}
 <div style="margin-top:28px"><button class="btn ghost" id="resetStats">${icon('trash',16)} Reset stats</button></div>`;
 $('#resetStats').onclick=()=>{stats={seconds:0,plays:0,tracks:{},artists:{}};saveStats(true);toast('Stats reset');statsPage(false)}}
function setNav(v){document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===v))}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{const v=b.dataset.view;if(v==='home')home();else if(v==='docs')docs();else if(v==='stats')statsPage();else if(v==='ranking')rankingPage();else if(v==='rooms')roomsPage();else{$('#searchInput').focus();search($('#searchInput').value.trim())}});
$('#backBtn').onclick=()=>{historyStack.pop();const f=historyStack[historyStack.length-1];if(f)f();else home(false)};
let debounce;$('#searchInput').addEventListener('input',e=>{clearTimeout(debounce);debounce=setTimeout(()=>search(e.target.value.trim()),350)});
function saveLib(){store.set('pm-liked',liked);store.set('pm-playlists',playlists);renderLib()}
function renderLib(){$('#likedCount').textContent=liked.length+' songs';
 $('#playlistList').innerHTML=playlists.map(p=>`<button class="lib-item" data-pl="${p.id}"><span class="pl-cover">${p.cover?`<img src="${esc(p.cover)}">`:icon('music',20)}</span><span><b>${esc(p.name)}</b><small>${p.tracks.length} songs</small></span></button>`).join('');
 document.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{const p=playlists.find(x=>x.id==b.dataset.pl);if(p)collectionPage(p.name,p.cover||art(p.tracks[0]||{}),p.tracks,p.id)})}
$('#likedBtn').onclick=()=>collectionPage('Liked Songs','',liked,null);
function toggleLike(t){const i=liked.findIndex(x=>key(x)===key(t));if(i>=0){liked.splice(i,1);toast('Removed from Liked Songs')}else{liked.unshift(t);toast('Added to Liked Songs')}saveLib();updateNow()}
function modal(html){$('#modalCard').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}
$('#modal').onclick=e=>{if(e.target.id==='modal')closeModal()};
$('#newPlaylist').onclick=()=>{modal(`<h2>New playlist</h2><label>Name</label><input type="text" id="plName" placeholder="My Playlist"><label>Cover image URL (optional)</label><input type="text" id="plCover" placeholder="https://…"><div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Cancel</button><button class="btn" id="createPl">Create</button></div>`);
 $('#createPl').onclick=()=>{const name=$('#plName').value.trim()||'My Playlist';playlists.unshift({id:Date.now(),name,cover:$('#plCover').value.trim(),tracks:[]});saveLib();closeModal();toast('Playlist created')}};
function addToPlaylistModal(t){modal(`<h2>Add to playlist</h2>${playlists.length?playlists.map(p=>`<button class="lib-item" data-addpl="${p.id}"><span class="pl-cover">${p.cover?`<img src="${esc(p.cover)}">`:icon('music',20)}</span><span><b>${esc(p.name)}</b><small>${p.tracks.length} songs</small></span></button>`).join(''):'<p style="color:#a7a7a7">No playlists yet. Create one from Your Library.</p>'}<div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Close</button></div>`);
 document.querySelectorAll('[data-addpl]').forEach(b=>b.onclick=()=>{const p=playlists.find(x=>x.id==b.dataset.addpl);if(p&&!p.tracks.some(x=>key(x)===key(t))){p.tracks.push(t);if(!p.cover)p.cover=art(t);saveLib();toast('Added to '+p.name)}closeModal()})}
function streamUrl(t){const p=new URLSearchParams({id:String(t.id),title:t.title||'',artist:t.artist||'',duration:String(t.duration||'')});if(t.source)p.set('source',t.source);if(t.isrc)p.set('isrc',t.isrc);const ln=store.get('pm-name','');if(ln)p.set('listener',ln);return '/api/music/stream?'+p}
function playList(list,i){queue=[...list];qIndex=i;playCurrent()}
function playCurrent(){const t=queue[qIndex];if(!t)return;failures=0;updateNow();toast('Loading '+t.title+'…');
 recordPlay(t);audio.src=streamUrl(t);audio.play().catch(()=>{});
 recent=[t,...recent.filter(x=>key(x)!==key(t))].slice(0,20);store.set('pm-recent',recent);renderQueue();prefetchNext();roomHostSync()}
function updateNow(){const t=queue[qIndex];if(!t)return;$('#nowCover').src=art(t);$('#nowTitle').textContent=t.title;$('#nowArtist').textContent=t.artist;
 $('#likeNow').innerHTML=icon(liked.some(x=>key(x)===key(t))?'heart-fill':'heart',20);$('#likeNow').classList.toggle('on',liked.some(x=>key(x)===key(t)));
 document.title=t.title+' • '+t.artist;if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,artwork:art(t)?[{src:art(t)}]:[]})}
$('#likeNow').onclick=()=>{if(queue[qIndex]){toggleLike(queue[qIndex]);renderCurrent(false)}};
$('#playBtn').onclick=()=>{if(!queue.length){toast('Pick a song first',1);return}audio.paused?audio.play():audio.pause()};
audio.onplay=()=>$('#playBtn').innerHTML=icon('pause',20);audio.onpause=()=>$('#playBtn').innerHTML=icon('play',20);$('#playBtn').innerHTML=icon('play',20);$('#likeNow').innerHTML=icon('heart',20);
audio.ontimeupdate=()=>{if(audio.duration){$('#seek').value=audio.currentTime/audio.duration*100;$('#curTime').textContent=fmt(audio.currentTime);$('#durTime').textContent=fmt(audio.duration)}};
$('#seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/100*audio.duration};
$('#volume').oninput=e=>audio.volume=e.target.value/100;audio.volume=.8;
function next(auto){if(repeat===2&&auto){audio.currentTime=0;audio.play();return}
 if(shuffle&&queue.length>1){let n;do{n=Math.floor(Math.random()*queue.length)}while(n===qIndex);qIndex=n}
 else if(qIndex<queue.length-1)qIndex++;else if(repeat===1)qIndex=0;else{toast('End of queue');return}playCurrent()}
$('#nextBtn').onclick=()=>next(false);$('#prevBtn').onclick=()=>{if(audio.currentTime>3){audio.currentTime=0;return}if(qIndex>0){qIndex--;playCurrent()}};
audio.onended=()=>next(true);
audio.onerror=async()=>{const t=queue[qIndex];if(!t||roomSyncing)return;failures++;
 let detail='audio error code '+(audio.error?audio.error.code:'unknown');
 try{const r=await fetch(streamUrl(t)+'&warm=1',{headers:{Range:'bytes=0-0'}});const j=await r.clone().json().catch(()=>null);
  detail='HTTP '+r.status+(j?': '+(j.error||'')+(j.detail?' — '+j.detail:''):'')}catch(e){detail=e.message}
 if(failures<2){toast('Error playing '+t.title+': '+detail+' — retrying…',1);setTimeout(()=>{audio.src=streamUrl(t)+'&retry='+Date.now();audio.play().catch(()=>{})},1000)}
 else{toast('Error playing '+t.title+': '+detail,1);next(false)}};
$('#shuffleBtn').onclick=e=>{shuffle=!shuffle;e.currentTarget.classList.toggle('on',shuffle);toast('Shuffle '+(shuffle?'on':'off'))};
$('#repeatBtn').onclick=e=>{repeat=(repeat+1)%3;e.currentTarget.classList.toggle('on',repeat>0);e.currentTarget.innerHTML=icon(repeat===2?'repeat-1':'repeat',20);toast(['Repeat off','Repeat all','Repeat one'][repeat])};
function renderQueue(){$('#queueList').innerHTML=queue.length?queue.map((t,i)=>`<div class="track ${i===qIndex?'playing':''}" data-q="${i}"><span class="idx">${i+1}</span><img src="${esc(art(t))}"><span><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span><span></span><span class="dur">${fmt(t.duration)}</span></div>`).join(''):'<p style="color:#a7a7a7">Queue is empty.</p>';
 document.querySelectorAll('[data-q]').forEach(el=>el.onclick=()=>{qIndex=+el.dataset.q;playCurrent()})}
$('#queueBtn').onclick=()=>{renderQueue();$('#queuePanel').classList.toggle('hidden')};
$('#closeQueue').onclick=()=>$('#queuePanel').classList.add('hidden');
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='Space'){e.preventDefault();$('#playBtn').click()}if(e.key==='ArrowRight')next(false);if(e.key==='ArrowLeft')$('#prevBtn').click()});
window.addEventListener('offline',()=>toast('You are offline',1));window.addEventListener('online',()=>toast('Back online'));
fetch('/healthz').then(r=>r.json()).then(j=>{$('#statusPill').textContent=j.ytm?'online':'search only'}).catch(()=>{$('#statusPill').textContent='offline';$('#statusPill').style.color='#e22134'});
renderLib();home();

/* ---- Faster loading: prefetch / cache warming ---- */
const prefetched=new Set();
function prefetchTracks(tracks){const list=(tracks||[]).filter(t=>t&&t.id&&!prefetched.has(key(t))).slice(0,5);
 if(!list.length)return;list.forEach(t=>prefetched.add(key(t)));
 fetch('/api/music/prefetch',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({tracks:list.map(t=>({id:t.id,title:t.title,artist:t.artist,duration:t.duration,source:t.source,isrc:t.isrc}))})}).catch(()=>{})}
function prefetchNext(){const nxt=[];if(qIndex+1<queue.length)nxt.push(queue[qIndex+1]);if(qIndex+2<queue.length)nxt.push(queue[qIndex+2]);prefetchTracks(nxt)}
let hoverTimer=null;
function hoverPrefetch(el,getTrack){el.addEventListener('mouseenter',()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{const t=getTrack();if(t)prefetchTracks([t])},250)});
 el.addEventListener('touchstart',()=>{const t=getTrack();if(t)prefetchTracks([t])},{passive:true})}
audio.addEventListener('timeupdate',()=>{if(audio.duration&&audio.duration-audio.currentTime<45)prefetchNext()});

/* ---- Global ranking ---- */
let rankPeriod='all';
async function rankingPage(push=true){currentRender=()=>rankingPage(false);setNav('ranking');if(push)historyStack.push(()=>rankingPage(false));
 const name=store.get('pm-name','');
 view.innerHTML=`<h1>${icon('trophy',30)} Ranking</h1><p class="sub">Everyone on this server — web plays and API plays count.</p>
 <div class="rank-bar"><div class="chips">${['today','week','all'].map(p=>`<button class="chip ${rankPeriod===p?'on':''}" data-period="${p}">${p==='all'?'All time':p[0].toUpperCase()+p.slice(1)}</button>`).join('')}</div>
 <label class="name-box">Your ranking name <input type="text" id="rankName" maxlength="40" placeholder="e.g. Ranjan" value="${esc(name)}"></label></div><div id="rankBody">${skeletons(3)}</div>`;
 view.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{rankPeriod=b.dataset.period;rankingPage(false)});
 $('#rankName').onchange=e=>{store.set('pm-name',e.target.value.trim());toast(e.target.value.trim()?'Ranking name saved: '+e.target.value.trim():'Ranking name cleared')};
 try{const r=await fetch('/api/music/ranking?period='+rankPeriod+'&limit=20').then(async x=>{const j=await x.json();if(!x.ok)throw new Error('HTTP '+x.status+': '+(j.error||'')+(j.detail?' — '+j.detail:''));return j});
  const medal=i=>i===0?'gold':i===1?'silver':i===2?'bronze':'';
  $('#rankBody').innerHTML=`<div class="stats-grid">
   <div class="stat-card"><span class="stat-ic">${icon('play',22)}</span><small>Total plays</small><b>${r.totalPlays}</b><span>all time, everyone</span></div>
   <div class="stat-card"><span class="stat-ic">${icon('zap',22)}</span><small>API hits</small><b>${r.apiHits}</b><span>card/list API usage</span></div>
   <div class="stat-card"><span class="stat-ic">${icon('users',22)}</span><small>Listeners ranked</small><b>${r.listeners.length}</b><span>${esc(rankPeriod)}</span></div></div>
  <h2>Top songs</h2>${r.songs.length?r.songs.map((t,i)=>`<div class="track stat-row"><span class="rank-num ${medal(i)}">${t.rank}</span><img loading="lazy" src="${esc(t.cover)}"><span><b>${esc(t.name)}</b><small>${esc(t.artist)}</small></span><span class="stat-meta">${t.plays} plays<small>${t.apiHits} API hits</small></span></div>`).join(''):'<div class="empty"><h2>No plays yet</h2><p>Play a song — it will rank here for everyone.</p></div>'}
  <h2>Top artists</h2>${r.artists.length?r.artists.map((a,i)=>`<div class="track stat-row"><span class="rank-num ${medal(i)}">${a.rank}</span><img loading="lazy" src="${esc(a.cover)}" style="border-radius:50%"><span><b>${esc(a.name)}</b></span><span class="stat-meta">${a.plays} plays</span></div>`).join(''):''}
  <h2>Top listeners</h2>${r.listeners.length?r.listeners.map((l,i)=>`<div class="track stat-row"><span class="rank-num ${medal(i)}">${l.rank}</span><span class="listener-av">${esc(l.name.slice(0,1).toUpperCase())}</span><span><b>${esc(l.name)}</b></span><span class="stat-meta">${l.plays} plays</span></div>`).join(''):'<p class="sub">Set your ranking name above, then play songs to appear here.</p>'}`}
 catch(e){$('#rankBody').innerHTML=errorBox(e.message,'rankingPage(false)')}}

/* ---- Play with friends: listening rooms ---- */
let room=null, roomTimer=null, roomSyncing=false, roomTrackKey='';
function roomName(){return store.get('pm-name','')||'Guest'}
async function roomApi(path,opts){const r=await fetch(path,opts);const j=await r.json().catch(()=>null);
 if(!r.ok)throw new Error('HTTP '+r.status+': '+((j&&j.error)||'request failed')+(j&&j.detail?' — '+j.detail:''));
 return j}
function roomsPage(push=true){currentRender=()=>roomsPage(false);setNav('rooms');if(push)historyStack.push(()=>roomsPage(false));
 if(room){renderRoom();return}
 view.innerHTML=`<h1>${icon('users',30)} Play with Friends</h1><p class="sub">Create a room, share the code, listen together in sync. Host controls playback.</p>
 <div class="room-grid">
  <div class="room-card"><h2>Create room</h2><label>Your name</label><input type="text" id="roomName" maxlength="40" value="${esc(store.get('pm-name',''))}" placeholder="Your name">
   <button class="btn" id="createRoom">${icon('plus',16)} Create room</button></div>
  <div class="room-card"><h2>Join room</h2><label>Your name</label><input type="text" id="joinName" maxlength="40" value="${esc(store.get('pm-name',''))}" placeholder="Your name">
   <label>Room code</label><input type="text" id="joinCode" maxlength="6" placeholder="ABC123" style="text-transform:uppercase">
   <button class="btn" id="joinRoom">${icon('users',16)} Join room</button></div>
 </div><div id="roomErr"></div>`;
 $('#createRoom').onclick=async()=>{try{const name=$('#roomName').value.trim()||'Host';store.set('pm-name',name);
   room=await roomApi('/api/music/rooms',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name})});
   startRoomPoll();renderRoom();toast('Room created: '+room.code)}catch(e){$('#roomErr').innerHTML=errorBox(e.message,'roomsPage(false)')}};
 $('#joinRoom').onclick=async()=>{try{const name=$('#joinName').value.trim()||'Guest';store.set('pm-name',name);
   const code=$('#joinCode').value.trim().toUpperCase();if(!code)throw new Error('Enter a room code');
   room=await roomApi('/api/music/rooms/'+encodeURIComponent(code)+'/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name})});
   startRoomPoll();renderRoom();toast('Joined room '+room.code)}catch(e){$('#roomErr').innerHTML=errorBox(e.message,'roomsPage(false)')}}}
function renderRoom(){if(!room)return;const s=room.state||{};
 view.innerHTML=`<h1>${icon('users',30)} Room <span class="room-code">${esc(room.code)}</span>
  <button class="icon-btn" id="copyCode" title="Copy code">${icon('copy',18)}</button></h1>
  <p class="sub">${room.isHost?'You are the host — play anything and everyone syncs.':'Host controls playback — sit back and listen.'} ${room.memberCount||1} listening</p>
  <div class="room-grid"><div class="room-card"><h2>Now playing</h2>
   ${s.track?`<div class="track"><img src="${esc(art(s.track))}"><span><b>${esc(s.track.title)}</b><small>${esc(s.track.artist)}</small></span><span class="stat-meta">${s.playing?'Playing':'Paused'}<small>${fmt(s.position||0)}</small></span></div>`:'<p class="sub">Nothing yet. '+(room.isHost?'Pick a song anywhere in the app.':'Waiting for host…')+'</p>'}
   <div class="modal-actions" style="justify-content:flex-start"><button class="btn ghost" id="leaveRoom">${icon('log-out',16)} Leave room</button></div></div>
  <div class="room-card"><h2>Listeners</h2>${(room.members||[]).map(m=>`<div class="track stat-row"><span class="listener-av">${esc(m.name.slice(0,1).toUpperCase())}</span><span><b>${esc(m.name)}</b>${m.host?'<small>host</small>':''}</span>${m.host?icon('crown',18):''}</div>`).join('')||'<p class="sub">Just you</p>'}</div></div>
  <div class="room-card" style="margin-top:14px"><h2>Chat</h2><div id="roomChat" class="room-chat">${(room.chat||[]).map(c=>`<p><b>${esc(c.name)}:</b> ${esc(c.text)}</p>`).join('')||'<p class="sub">No messages yet</p>'}</div>
   <div class="chat-row"><input type="text" id="chatText" maxlength="300" placeholder="Message…"><button class="btn" id="sendChat">${icon('send',16)} Send</button></div></div>`;
 const cc=$('#copyCode');if(cc)cc.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(room.code);toast('Code copied: '+room.code)};
 $('#leaveRoom').onclick=leaveRoom;
 const send=async()=>{const text=$('#chatText').value.trim();if(!text)return;$('#chatText').value='';
  try{const r=await roomApi('/api/music/rooms/'+room.code+'/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({memberId:room.memberId,text})});
   room={...room,...r};renderRoom()}catch(e){toast(e.message,1)}};
 $('#sendChat').onclick=send;$('#chatText').onkeydown=e=>{if(e.key==='Enter')send()};
 const chatEl=$('#roomChat');if(chatEl)chatEl.scrollTop=chatEl.scrollHeight}
async function leaveRoom(){if(!room)return;const code=room.code,memberId=room.memberId;
 clearInterval(roomTimer);roomTimer=null;room=null;roomTrackKey='';
 fetch('/api/music/rooms/'+code+'/leave',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({memberId})}).catch(()=>{});
 toast('Left room');roomsPage(false)}
function startRoomPoll(){clearInterval(roomTimer);roomTimer=setInterval(pollRoom,1500)}
async function pollRoom(){if(!room)return;
 try{const r=await roomApi('/api/music/rooms/'+room.code+'?memberId='+encodeURIComponent(room.memberId));
  const wasHost=room.isHost,token=room.hostToken,memberId=room.memberId;
  room={...r,memberId,hostToken:token,isHost:wasHost};
  if(!wasHost)syncGuest(r.state);
  if(currentRender&&String(currentRender).includes('roomsPage')||document.querySelector('.room-code'))renderRoom()}
 catch(e){clearInterval(roomTimer);toast('Room error: '+e.message,1);room=null;if(document.querySelector('.room-code'))roomsPage(false)}}
function syncGuest(s){if(!s||!s.track)return;const k=key(s.track);
 if(k!==roomTrackKey){roomTrackKey=k;roomSyncing=true;queue=[s.track];qIndex=0;updateNow();renderQueue();
  audio.src=streamUrl(s.track);
  audio.addEventListener('loadedmetadata',function once(){audio.removeEventListener('loadedmetadata',once);
   if(Math.abs(audio.currentTime-(s.position||0))>2)audio.currentTime=s.position||0;
   if(s.playing)audio.play().catch(()=>{});roomSyncing=false});
  prefetchTracks(s.queue?s.queue.slice((s.qIndex||0)+1,(s.qIndex||0)+3):[]);return}
 if(s.playing&&audio.paused)audio.play().catch(()=>{});
 if(!s.playing&&!audio.paused)audio.pause();
 if(audio.duration&&Math.abs(audio.currentTime-(s.position||0))>3)audio.currentTime=s.position||0}
function roomHostSync(){if(!room||!room.isHost)return;const t=queue[qIndex];if(!t)return;
 roomApi('/api/music/rooms/'+room.code+'/state',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({hostToken:room.hostToken,track:t,playing:!audio.paused,position:audio.currentTime||0,queue,qIndex})})
  .then(r=>{room={...room,...r}}).catch(e=>toast('Room sync error: '+e.message,1))}
audio.addEventListener('play',()=>roomHostSync());
audio.addEventListener('pause',()=>roomHostSync());
setInterval(()=>{if(room&&room.isHost&&!audio.paused)roomHostSync()},5000);

/* ---- Playlist cover art maker ---- */
const COVER_GRADIENTS=[['#1db954','#0a3d1e'],['#450af5','#c4efd9'],['#e22134','#2b0a3d'],['#f59e0b','#7c2d12'],['#0ea5e9','#1e1b4b'],['#ec4899','#500724'],['#facc15','#166534'],['#111827','#374151'],['#7c3aed','#db2777'],['#14b8a6','#0f172a']];
const COVER_FONTS=['Inter','Bebas Neue','Playfair Display','Space Grotesk','Permanent Marker','JetBrains Mono'];
function coverMaker(plId,plName){const pl=playlists.find(p=>p.id===plId);
 const st={title:plName||'My Playlist',subtitle:'',font:'Inter',grad:0,c1:COVER_GRADIENTS[0][0],c2:COVER_GRADIENTS[0][1],angle:135,text:'#ffffff',size:64,align:'center',pos:'middle',pattern:'circles',shadow:true};
 modal(`<h2>${icon('palette',20)} Cover maker</h2>
 <div class="cover-editor"><canvas id="coverCanvas" width="600" height="600"></canvas>
 <div class="cover-controls">
  <label>Title</label><input type="text" id="cvTitle" maxlength="60" value="${esc(st.title)}">
  <label>Subtitle</label><input type="text" id="cvSub" maxlength="60" placeholder="optional">
  <label>Font</label><select id="cvFont">${COVER_FONTS.map(f=>`<option style="font-family:${f}">${f}</option>`).join('')}</select>
  <label>Gradient</label><div class="grad-row">${COVER_GRADIENTS.map((g,i)=>`<button class="grad-swatch" data-grad="${i}" style="background:linear-gradient(135deg,${g[0]},${g[1]})" title="Gradient ${i+1}"></button>`).join('')}</div>
  <div class="cover-2col"><span><label>Color 1</label><input type="color" id="cvC1" value="${st.c1}"></span><span><label>Color 2</label><input type="color" id="cvC2" value="${st.c2}"></span>
  <span><label>Text color</label><input type="color" id="cvText" value="#ffffff"></span></div>
  <label>Gradient angle <span id="cvAngleVal">135°</span></label><input type="range" id="cvAngle" min="0" max="360" value="135">
  <label>Text size</label><input type="range" id="cvSize" min="28" max="120" value="64">
  <div class="cover-2col"><span><label>Align</label><select id="cvAlign"><option>left</option><option selected>center</option><option>right</option></select></span>
  <span><label>Position</label><select id="cvPos"><option>top</option><option selected>middle</option><option>bottom</option></select></span>
  <span><label>Pattern</label><select id="cvPattern"><option>none</option><option selected>circles</option><option>waves</option><option>grid</option><option>bars</option><option>stars</option></select></span></div>
  <label class="check-row"><input type="checkbox" id="cvShadow" checked> Text shadow / glow</label>
 </div></div>
 <div class="modal-actions"><button class="btn ghost" id="cvRandom">${icon('shuffle',16)} Randomize</button>
 <button class="btn ghost" id="cvDownload">${icon('download',16)} Download PNG</button>
 <button class="btn ghost" onclick="closeModal()">Cancel</button>
 <button class="btn" id="cvSave">${icon('heart',16)} Save as cover</button></div>`);
 $('#modalCard').classList.add('wide');
 const cv=$('#coverCanvas'),ctx=cv.getContext('2d');
 function draw(){const W=600,H=600,a=st.angle*Math.PI/180;
  const g=ctx.createLinearGradient(W/2-Math.cos(a)*W/2,H/2-Math.sin(a)*H/2,W/2+Math.cos(a)*W/2,H/2+Math.sin(a)*H/2);
  g.addColorStop(0,st.c1);g.addColorStop(1,st.c2);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#ffffff';ctx.strokeStyle='#ffffff';
  if(st.pattern==='circles'){for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(90+i*78,110+(i%3)*170,34+(i%4)*20,0,7);ctx.fill()}}
  else if(st.pattern==='waves'){ctx.lineWidth=10;for(let y=60;y<H;y+=70){ctx.beginPath();for(let x=0;x<=W;x+=10)ctx.lineTo(x,y+Math.sin(x/55+y)*22);ctx.stroke()}}
  else if(st.pattern==='grid'){ctx.lineWidth=2;for(let x=0;x<=W;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<=H;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}}
  else if(st.pattern==='bars'){for(let i=0;i<12;i++){const h=90+((i*73)%300);ctx.fillRect(36+i*46,H-h-36,26,h)}}
  else if(st.pattern==='stars'){for(let i=0;i<70;i++){const x=(i*137)%W,y=(i*211)%H;ctx.beginPath();ctx.arc(x,y,2+(i%3),0,7);ctx.fill()}}
  ctx.restore();
  const x=st.align==='left'?54:st.align==='right'?W-54:W/2;
  const yBase=st.pos==='top'?130:st.pos==='bottom'?H-150:H/2;
  ctx.textAlign=st.align;ctx.fillStyle=st.text;
  ctx.shadowColor=st.shadow?'rgba(0,0,0,.65)':'transparent';ctx.shadowBlur=st.shadow?26:0;ctx.shadowOffsetY=st.shadow?6:0;
  const words=(st.title||'My Playlist').split(/\s+/),lines=[];let line='';
  ctx.font=`900 ${st.size}px "${st.font}",sans-serif`;
  for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>W-100&&line){lines.push(line);line=w}else line=test}
  if(line)lines.push(line);
  lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,x,yBase+(i-(lines.length-1)/2)*(st.size*1.12)));
  if(st.subtitle){ctx.font=`600 ${Math.max(22,st.size*.42)}px "${st.font}",sans-serif`;ctx.globalAlpha=.92;
   ctx.fillText(st.subtitle,x,yBase+lines.length*st.size*.62+34);ctx.globalAlpha=1}
  ctx.shadowBlur=0}
 const upd=()=>{st.title=$('#cvTitle').value;st.subtitle=$('#cvSub').value;st.font=$('#cvFont').value;
  st.c1=$('#cvC1').value;st.c2=$('#cvC2').value;st.text=$('#cvText').value;st.angle=+$('#cvAngle').value;
  $('#cvAngleVal').textContent=st.angle+'°';st.size=+$('#cvSize').value;st.align=$('#cvAlign').value;
  st.pos=$('#cvPos').value;st.pattern=$('#cvPattern').value;st.shadow=$('#cvShadow').checked;draw()};
 ['cvTitle','cvSub','cvFont','cvC1','cvC2','cvText','cvAngle','cvSize','cvAlign','cvPos','cvPattern','cvShadow']
  .forEach(id=>{$('#'+id).addEventListener('input',upd);$('#'+id).addEventListener('change',upd)});
 document.querySelectorAll('[data-grad]').forEach(b=>b.onclick=()=>{const g=COVER_GRADIENTS[+b.dataset.grad];
  st.c1=g[0];st.c2=g[1];$('#cvC1').value=g[0];$('#cvC2').value=g[1];upd()});
 $('#cvRandom').onclick=()=>{const g=COVER_GRADIENTS[Math.floor(Math.random()*COVER_GRADIENTS.length)];
  st.c1=g[0];st.c2=g[1];$('#cvC1').value=g[0];$('#cvC2').value=g[1];
  $('#cvFont').value=COVER_FONTS[Math.floor(Math.random()*COVER_FONTS.length)];
  $('#cvPattern').value=['none','circles','waves','grid','bars','stars'][Math.floor(Math.random()*6)];
  $('#cvAngle').value=Math.floor(Math.random()*360);upd()};
 $('#cvDownload').onclick=()=>{const a=document.createElement('a');a.download=(st.title||'cover').replace(/[^\w-]+/g,'-')+'-cover.png';a.href=cv.toDataURL('image/png');a.click()};
 $('#cvSave').onclick=()=>{if(pl){pl.cover=cv.toDataURL('image/png');saveLib();toast('Cover saved to '+pl.name);
   $('#modalCard').classList.remove('wide');closeModal();collectionPage(pl.name,pl.cover,pl.tracks,pl.id)}
  else toast('Open a playlist first, then Make cover',1)};
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(draw);
 draw()}
