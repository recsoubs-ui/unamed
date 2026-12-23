// Serveur du jeu : sert la page (Vite en dev, dossier dist en prod) + pont chat YouTube en SSE.
//   npm run dev    -> http://localhost:5181 (rechargement à chaud)
//   npm start      -> build puis http://localhost:5181
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { YouTubeLiveChat } from './youtube.mjs';
import { MockLiveChat } from './mockChat.mjs';

const ChatSource = process.env.YT_MOCK ? MockLiveChat : YouTubeLiveChat;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 5181;
const DEV = process.argv.includes('--dev');

// --- Pont YouTube : une connexion par source, partagée entre les onglets ---
const MAX_LIVES = 10;
const chats = new Map(); // source -> { chat, clients:Set, last }

function getChat(source) {
  let c = chats.get(source);
  if (!c) {
    const chat = new ChatSource(source);
    c = { chat, clients: new Set(), last: null };
    chat.on('message', (m) => broadcast(c, 'message', m));
    chat.on('status', (s) => {
      c.last = s;
      broadcast(c, 'status', s);
      console.log(`[youtube] ${s.state} ${s.info || ''}`);
    });
    chat.start();
    chats.set(source, c);
  }
  return c;
}

function broadcast(c, event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of c.clients) res.write(payload);
}

function handleEvents(req, res, url) {
  const source = (url.searchParams.get('source') || '').trim();
  if (!source) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Paramètre "source" manquant');
  }
  // En ligne, n'importe qui peut ouvrir la page : on limite le nombre de lives suivis à la fois
  if (!chats.has(source) && chats.size >= MAX_LIVES) return res.writeHead(503).end();
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
  res.write('retry: 3000\n\n');
  const c = getChat(source);
  c.clients.add(res);
  if (c.last) res.write(`event: status\ndata: ${JSON.stringify(c.last)}\n\n`);
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => {
    clearInterval(ping);
    c.clients.delete(res);
    // Coupe la lecture du chat 60 s après le départ du dernier onglet.
    setTimeout(() => {
      if (c.clients.size === 0 && chats.get(source) === c) {
        c.chat.stop();
        chats.delete(source);
      }
    }, 60000);
  });
}

// --- Fichiers statiques (prod) ---
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.json': 'application/json' };
function serveStatic(req, res, url) {
  const dist = path.join(root, 'dist');
  let file = path.normalize(path.join(dist, decodeURIComponent(url.pathname)));
  if (!file.startsWith(dist)) return res.writeHead(403).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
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

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/youtube/events') return handleEvents(req, res, url);
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, youtube: [...chats.values()].map((c) => c.last) }));
  }
  if (vite) return vite.middlewares(req, res);
  return serveStatic(req, res, url);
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
