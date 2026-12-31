// Serveur du jeu : sert la page (Vite en dev, dossier dist en prod) + pont chat YouTube.
//   npm run dev    -> http://localhost:5181 (rechargement à chaud)
//   npm start      -> build puis http://localhost:5181
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { YouTubeLiveChat, parseVideoId } from './youtube.mjs';
import { MockLiveChat } from './mockChat.mjs';
import { voiceOf, hasVoice, warmUp } from './voice.mjs';

const ChatSource = process.env.YT_MOCK ? MockLiveChat : YouTubeLiveChat;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 5181;
const DEV = process.argv.includes('--dev');

// --- Pont YouTube : un lecteur par live, partagé entre les onglets ---
// La page demande les nouveaux messages toutes les 2 s. Une connexion ouverte en continu casse trop
// souvent sur téléphone (réseau mobile, changement d'application).
const MAX_LIVES = 10; // en ligne, n'importe qui peut ouvrir la page
const KEEP = 500; // messages gardés pour une page qui revient après une coupure
const IDLE = 120000; // sans page à l'écoute, on arrête de lire le chat
const chats = new Map(); // live -> { chat, status, log, count, asked }

function getChat(source) {
  const key = parseVideoId(source) || source;
  let c = chats.get(key);
  if (!c) {
    if (chats.size >= MAX_LIVES) return null;
    const chat = new ChatSource(source);
    c = { chat, status: { state: 'connecting', info: 'Connexion au live…' }, log: [], count: 0, asked: 0 };
    chat.on('message', ({ name, text, paid }) => {
      c.log.push({ n: ++c.count, name, text, ...(paid && { paid }) });
      if (c.log.length > KEEP) c.log.shift();
    });
    chat.on('likes', (n) => (c.likes = n));
    chat.on('status', (s) => {
      c.status = { state: s.state, info: s.info, videoId: s.videoId };
      console.log(`[youtube] ${s.state} ${s.info || ''}`);
    });
    chats.set(key, c);
    chat.start();
    warmUp();
  }
  c.asked = Date.now();
  return c;
}
setInterval(() => {
  for (const [key, c] of chats) {
    if (Date.now() - c.asked < IDLE) continue;
    c.chat.stop();
    chats.delete(key);
  }
}, 30000).unref();

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
/** Nouveaux messages après le numéro `after` ; sans numéro, seulement ceux à venir. */
function handleMessages(res, url) {
  const source = (url.searchParams.get('source') || '').trim().slice(0, 300);
  if (!source) return json(res, 400, { error: 'Lien manquant' });
  const c = getChat(source);
  if (!c) return json(res, 503, { error: 'Trop de lives en même temps, réessaie plus tard.' });
  const asked = url.searchParams.get('after');
  // Serveur redémarré : son compteur est reparti de zéro
  const after = asked === null ? c.count : Number(asked) > c.count ? 0 : Number(asked) || 0;
  json(res, 200, { status: c.status, likes: c.likes ?? null, next: c.count, messages: c.log.filter((m) => m.n > after).map(({ n, ...m }) => m) });
}

/** Voix d'un message du chat (WAV). 204 : pas de voix, la page prend celle du téléphone. */
async function handleVoice(res, url) {
  const audio = await voiceOf(url.searchParams.get('text') || '', url.searchParams.get('voice') === '1' ? 1 : 0);
  if (!audio) return res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
  res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': audio.length, 'Cache-Control': 'no-store' });
  res.end(audio);
}

// --- Fichiers statiques (prod) ---
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
function serveStatic(req, res, url) {
  const dist = path.join(root, 'dist');
  let file = path.normalize(path.join(dist, decodeURIComponent(url.pathname)));
  if (!file.startsWith(dist)) return res.writeHead(403).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    // « /douane » doit devenir « /douane/ », sinon la page ne trouve pas ses fichiers
    if (!url.pathname.endsWith('/')) return res.writeHead(301, { Location: `/${path.relative(dist, file)}/` }).end();
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Introuvable');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

let vite = null;
if (!DEV && !fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('dist/ absent : lance "npm start" (build + serveur) ou "npm run dev".');
  process.exit(1);
}

function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/youtube/messages') return handleMessages(res, url);
  if (url.pathname === '/api/voice') return handleVoice(res, url);
  if (url.pathname === '/api/health') return json(res, 200, { ok: true, voice: hasVoice() });
  if (vite) return vite.middlewares(req, res);
  return serveStatic(req, res, url);
}
const server = http.createServer((req, res) => {
  try {
    route(req, res);
  } catch {
    // Adresse mal formée (robots) : ne doit pas arrêter le serveur pendant un live
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
});
if (DEV) {
  const { createServer } = await import('vite');
  // HMR sur le même port : le rechargement à chaud marche aussi depuis le téléphone.
  vite = await createServer({ root, server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
}

/** Adresses IPv4 du Mac sur le réseau local (Wi-Fi / Ethernet). */
function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

// Écoute sur toutes les interfaces : accessible depuis un téléphone sur le même Wi-Fi.
server.listen(PORT, '0.0.0.0', () => {
  console.log(`💰 Demande de l’argent !${DEV ? ' (dev)' : ''}`);
  console.log(`   Sur cet ordinateur : http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`   Sur ton téléphone (même Wi-Fi) : http://${ip}:${PORT}`);
});
