// Lecture du chat d'un live YouTube.
// Mode par défaut : point d'accès web public de YouTube (aucune clé requise).
// Mode officiel : YouTube Data API v3 si une clé est fournie (YT_API_KEY).
import { EventEmitter } from 'node:events';


const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const HEADERS = { 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8', Cookie: 'CONSENT=YES+cb; SOCS=CAI' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Extrait l'identifiant de vidéo d'une URL / d'un ID ; renvoie null pour une chaîne (@pseudo). */
export function parseVideoId(source) {
  const s = String(source || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/|\/video\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** URL de la page « live » d'une chaîne à partir de @pseudo (avec ou sans @), d'une URL de chaîne ou d'un ID UC… */
export function channelLiveUrl(source) {
  let s = String(source || '').trim();
  try { s = decodeURIComponent(s); } catch { /* « % » isolé : texte gardé tel quel */ }
  if (/^UC[\w-]{22}$/.test(s)) return `https://www.youtube.com/channel/${s}/live`;
  const at = s.replace(/\s+/g, '').match(/^@?([\p{L}\p{M}\p{N}_.·-]+)$/u);
  if (at && !/\.(com|be|fr)$/i.test(at[1])) return `https://www.youtube.com/@${encodeURIComponent(at[1])}/live`;
  const name = s.match(/youtube\.com\/@([\p{L}\p{M}\p{N}_.·-]+)/u);
  if (name) return `https://www.youtube.com/@${encodeURIComponent(name[1])}/live`;
  const m = s.match(/youtube\.com\/((?:channel\/UC[\w-]{22})|(?:c\/[\w.-]+)|(?:user\/[\w.-]+))/);
  return m ? `https://www.youtube.com/${m[1]}/live` : null;
}

/** Vidéo en direct affichée par la page « /live » d'une chaîne ; null si rien n'est en direct (un live programmé ne compte pas). */
export function liveOnPage(html) {
  if (!/"isLive":true/.test(html) || /"isUpcoming":true/.test(html)) return null;
  return (html.match(/"currentVideoEndpoint":.{0,600}?"videoId":"([\w-]{11})"/s) || html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/))?.[1] || null;
}
/** Première vidéo marquée « EN DIRECT » dans l'onglet « En direct » d'une chaîne. */
export const liveInList = (html) => html.match(/"THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE","animationActivationTargetId":"([\w-]{11})"/)?.[1] || null;

/** La chaîne existe mais n'est pas en direct : on attend, ce n'est pas une panne. */
class NotLive extends Error {}

function runsToText(runs = []) {
  return runs
    .map((r) => {
      if (r.text) return r.text;
      if (r.emoji) return r.emoji.isCustomEmoji ? r.emoji.shortcuts?.[0] || '' : r.emoji.emojiId || r.emoji.shortcuts?.[0] || '';
      return '';
    })
    .join('')
    .trim();
}

/** Transforme la réponse get_live_chat en { messages, continuation, timeoutMs }. */
export function parseChatResponse(json) {
  const lcc = json?.continuationContents?.liveChatContinuation;
  if (!lcc) return { messages: [], continuation: null, timeoutMs: 3000, ended: true };
  const messages = [];
  for (const a of lcc.actions || []) {
    const item = a.addChatItemAction?.item;
    if (!item) continue;
    const r = item.liveChatTextMessageRenderer || item.liveChatPaidMessageRenderer;
    if (!r) continue;
    const text = runsToText(r.message?.runs);
    const name = r.authorName?.simpleText || 'Anonyme';
    if (!text && !item.liveChatPaidMessageRenderer) continue;
    messages.push({
      id: r.id,
      name,
      text,
      ts: Math.floor(Number(r.timestampUsec || 0) / 1000),
      paid: item.liveChatPaidMessageRenderer ? r.purchaseAmountText?.simpleText || true : null,
    });
  }
  const c = lcc.continuations?.[0] || {};
  const data = c.invalidationContinuationData || c.timedContinuationData || c.reloadContinuationData || c.liveChatReplayContinuationData;
  return { messages, continuation: data?.continuation || null, timeoutMs: data?.timeoutMs || 2000, ended: !data };
}

/** Trouve clé, version du client et continuation « Chat en direct » (tous les messages) dans la page live_chat. */
export function parseLiveChatPage(html) {
  const key = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || html.match(/"clientVersion":"([\d.]+)"/)?.[1];
  let continuation = null;
  const dataMatch = html.match(/(?:window\["ytInitialData"\]|var ytInitialData)\s*=\s*(\{.+?\});\s*<\/script>/s);
  if (dataMatch) {
    try {
      const data = JSON.parse(dataMatch[1]);
      const lcr = data?.contents?.liveChatRenderer;
      const items = lcr?.header?.liveChatHeaderRenderer?.viewSelector?.sortFilterSubMenuRenderer?.subMenuItems;
      const all = items?.[1] || items?.[0];
      continuation = all?.continuation?.reloadContinuationData?.continuation || null;
      if (!continuation) {
        const c = lcr?.continuations?.[0] || {};
        continuation = (c.invalidationContinuationData || c.timedContinuationData || c.reloadContinuationData)?.continuation || null;
      }
    } catch {
      /* repli sur la regex ci-dessous */
    }
  }
  if (!continuation) continuation = html.match(/"continuation":"([^"]+)"/)?.[1] || null;
  return { key, clientVersion, continuation };
}

/** Nombre de likes dans la réponse updated_metadata ; null si la chaîne les cache. */
export const likesIn = (text) => { const n = text.match(/"likeCountIfIndifferentNumber":"(\d+)"/)?.[1]; return n ? Number(n) : null; };

export class YouTubeLiveChat extends EventEmitter {
  constructor(source, { apiKey = process.env.YT_API_KEY, fetchImpl = fetch } = {}) {
    super();
    this.source = source;
    this.apiKey = apiKey;
    this.fetch = fetchImpl;
    this.running = false;
    this.seen = new Set();
    this.videoId = null;
    this.state = 'idle';
  }

  _status(state, info = '') {
    this.state = state;
    this.statusInfo = info;
    this.emit('status', { state, info, videoId: this.videoId });
  }

  async _text(url) {
    const res = await this.fetch(url, { headers: HEADERS, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`);
    return res.text();
  }

  async resolveVideoId() {
    const direct = parseVideoId(this.source);
    if (direct) return direct;
    const live = channelLiveUrl(this.source);
    if (!live) throw new Error('Je ne reconnais pas ce @. Écris-le comme sur YouTube, par exemple @machaine.');
    const page = async (url) => {
      const res = await this.fetch(url, { headers: HEADERS, redirect: 'follow' });
      if (res.status === 404) throw new Error('Chaîne introuvable. Vérifie ton @, écrit comme sur YouTube.');
      if (!res.ok) throw new Error(`YouTube a répondu HTTP ${res.status}`);
      return res.text();
    };
    // YouTube ne montre pas toujours le live sur la première page : on regarde aussi la liste des directs
    const id = liveOnPage(await page(live)) || liveInList(await page(live.replace(/\/live$/, '/streams')));
    if (!id) throw new NotLive('Chaîne trouvée, pas encore en direct. Dès que ton live commence, je m’y branche tout seul.');
    return id;
  }

  _accept(messages, since) {
    for (const m of messages) {
      if (this.seen.has(m.id)) continue;
      this.seen.add(m.id);
      if (this.seen.size > 5000) this.seen = new Set([...this.seen].slice(-2000));
      if (m.ts && m.ts < since) continue; // historique d'avant la connexion
      this.emit('message', m);
    }
  }

  async start() {
    this.running = true;
    let attempt = 0;
    while (this.running) {
      try {
        if (this.state !== 'waiting') this._status('connecting', 'Connexion au live…');
        this.videoId = await this.resolveVideoId();
        if (this.apiKey) await this._runOfficial();
        else await this._runWeb();
        if (this.running) this._status('ended', 'Le live est terminé ou le chat est fermé.');
        attempt += 1;
      } catch (e) {
        attempt = e instanceof NotLive ? 4 : attempt + 1; // 12 s entre deux recherches du live
        this._status(e instanceof NotLive ? 'waiting' : 'error', e.message);
      }
      if (!this.running) break;
      await sleep(Math.min(30000, 3000 * attempt));
    }
  }

  stop() {
    this.running = false;
    this._status('stopped');
  }

  async _runWeb() {
    const html = await this._text(`https://www.youtube.com/live_chat?is_popout=1&v=${this.videoId}`);
    let { key, clientVersion, continuation } = parseLiveChatPage(html);
    if (!key || !continuation) throw new Error('Chat introuvable : le live est-il public et le chat activé ?');
    const since = Date.now() - 3000;
    this._status('live', `Connecté au chat de ${this.videoId}`);
    let nextLikes = 0;
    while (this.running && continuation) {
      if (Date.now() > nextLikes) {
        nextLikes = Date.now() + 20000;
        this._likes(key, clientVersion); // sans attendre : le chat passe avant
      }
      const res = await this.fetch(`https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${key}&prettyPrint=false`, {
        method: 'POST',
        headers: { ...HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: clientVersion || '2.20240101.00.00', hl: 'fr' } }, continuation }),
      });
      if (!res.ok) throw new Error(`YouTube a répondu HTTP ${res.status}`);
      const parsed = parseChatResponse(await res.json());
      this._accept(parsed.messages, since);
      if (parsed.ended) return;
      continuation = parsed.continuation;
      await sleep(Math.max(1000, Math.min(5000, parsed.timeoutMs)));
    }
  }

  /** Lit les likes du live. En cas d'échec, le jeu garde le dernier nombre connu. */
  async _likes(key, clientVersion) {
    try {
      const res = await this.fetch(`https://www.youtube.com/youtubei/v1/updated_metadata?key=${key}&prettyPrint=false`, {
        method: 'POST',
        headers: { ...HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: clientVersion || '2.20240101.00.00', hl: 'fr' } }, videoId: this.videoId }),
      });
      const likes = res.ok ? likesIn(await res.text()) : null;
      if (likes !== null) this.emit('likes', likes);
    } catch { /* réseau : on réessaie dans 20 s */ }
  }

  async _runOfficial() {
    const api = 'https://www.googleapis.com/youtube/v3';
    const v = await (await this.fetch(`${api}/videos?part=liveStreamingDetails&id=${this.videoId}&key=${this.apiKey}`)).json();
    if (v.error) throw new Error(`API YouTube : ${v.error.message}`);
    const chatId = v.items?.[0]?.liveStreamingDetails?.activeLiveChatId;
    if (!chatId) throw new Error('Pas de chat actif sur cette vidéo (live terminé ?).');
    this._status('live', `Connecté (API officielle) au chat de ${this.videoId}`);
    let pageToken = '';
    let first = true;
    while (this.running) {
      const url = `${api}/liveChat/messages?liveChatId=${chatId}&part=snippet,authorDetails&maxResults=200&key=${this.apiKey}${pageToken ? `&pageToken=${pageToken}` : ''}`;
      const data = await (await this.fetch(url)).json();
      if (data.error) throw new Error(`API YouTube : ${data.error.message}`);
      const messages = (data.items || []).map((it) => ({
        id: it.id,
        name: it.authorDetails?.displayName || 'Anonyme',
        text: it.snippet?.displayMessage || '',
        ts: Date.parse(it.snippet?.publishedAt) || 0,
        paid: it.snippet?.type === 'superChatEvent' ? it.snippet?.superChatDetails?.amountDisplayString || true : null,
      }));
      if (first) messages.forEach((m) => this.seen.add(m.id)); // ignore l'historique
      else this._accept(messages, 0);
      first = false;
      pageToken = data.nextPageToken || pageToken;
      await sleep(Math.max(2000, data.pollingIntervalMillis || 5000));
    }
  }
}
