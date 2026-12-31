// Faux chat YouTube pour tester sans live (YT_MOCK=1) : mêmes événements que YouTubeLiveChat.
import { EventEmitter } from 'node:events';

// YT_MOCK_LINES : autres messages de test, en JSON [[pseudo, texte], …]
const LINES = process.env.YT_MOCK_LINES ? JSON.parse(process.env.YT_MOCK_LINES) : [
  ['@Ines_77', "Bonjour monsieur, c'est pour mon cadeau de Noël s'il vous plaît"],
  ['@Bills94444', 'alo doudou'],
  ['@Zoe', 'donne espèce de connard'],
];

export class MockLiveChat extends EventEmitter {
  constructor(source) {
    super();
    this.source = source;
    this.i = 0;
  }
  start() {
    setTimeout(() => this.emit('status', { state: 'live', info: `Connecté (simulation) à ${this.source}`, videoId: this.source }), 200);
    this.emit('likes', Number(process.env.YT_MOCK_LIKES) || 0);
    this.timer = setInterval(() => {
      const [name, text] = LINES[this.i % LINES.length];
      this.emit('message', { id: `m${this.i}`, name, text, ts: Date.now(), paid: null });
      if (++this.i >= LINES.length) clearInterval(this.timer);
    }, 700);
  }
  stop() {
    clearInterval(this.timer);
  }
}
