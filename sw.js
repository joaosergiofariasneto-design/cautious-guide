/* Guarda o app no aparelho para abrir sem internet na escola.
   IMPORTANTE: mudou qualquer arquivo da lista ARQ? Aumente VERSAO, senão os aparelhos continuam na versão antiga.
   As fotos e os cadastros NÃO passam por aqui: quem guarda e envia é o Firestore. */
const VERSAO = 'v31';
const CACHE = 'sorriso-' + VERSAO;
const FB = 'https://www.gstatic.com/firebasejs/11.0.2/';
const ARQ = ['./', 'app.js', 'laudo.js', 'lista.js', 'resultados.js', 'copia.js', 'posicoes.js', 'config.js', 'style.css', 'instalar.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const LIB = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => FB + f);

/* ou guarda tudo, ou não instala: nunca fica uma mistura de versões */
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c =>
  c.addAll([...ARQ.map(u => new Request(u, { cache: 'reload' })), ...LIB]))));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sorriso-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });

const RAIZ = new URL('./', self.location).href;
const NOSSOS = new Set([...ARQ.map(u => new URL(u, RAIZ).href), RAIZ + 'index.html', ...LIB]);

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), limpo = u.origin + u.pathname;
  if (!NOSSOS.has(limpo)) return;
  const chave = limpo === RAIZ + 'index.html' ? RAIZ : limpo;
  e.respondWith(caches.open(CACHE).then(c => c.match(chave)).then(r => r || fetch(e.request)));
});
