/* sw.js — faz o app abrir mesmo sem internet.
   - Arquivos do próprio app: rede primeiro (pega sempre a versão nova
     quando há sinal), cache como reserva quando não há.
   - Bibliotecas externas versionadas (Firebase, jsPDF, fontes): cache primeiro.
   - Chamadas ao Firestore/login NÃO passam por aqui: o próprio Firebase
     já guarda os dados offline. */
const VERSAO = 'garagem-v6';
const SHELL = [
  './', './index.html', './manifest.json',
  './css/estilo.css',
  './js/app.js', './js/firestore-dados.js', './js/exportar.js',
  './img/favicon-32.png', './img/icon-192.png',
  './img/carroceria.jpg', './img/carroceria_dir.png',
  './img/fus_painel.jpg', './img/fus_motor.jpg', './img/rele_esq.jpg', './img/rele_dir.jpg'
];
const EXTERNOS = ['www.gstatic.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// Apaga só as versões antigas DESTE app. Os outros apps ficam no mesmo
// endereço (github.io) e dividem o armazenamento: não mexer nos deles.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('garagem-') && k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Bibliotecas externas: cache primeiro.
  if (EXTERNOS.includes(url.hostname)) {
    // Só as bibliotecas do Firebase (firebasejs/...); nunca as APIs.
    if (url.hostname === 'www.gstatic.com' && !url.pathname.startsWith('/firebasejs/')) return;
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') {
          const copia = res.clone();
          caches.open(VERSAO).then(c => c.put(req, copia));
        }
        return res;
      }))
    );
    return;
  }

  // Arquivos do próprio app: rede primeiro, cache como reserva.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) {
          const copia = res.clone();
          caches.open(VERSAO).then(c => c.put(req, copia));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true })
        .then(hit => hit || caches.match('./index.html')))
    );
  }
});
