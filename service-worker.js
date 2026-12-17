/**
 * ColorAid — Service Worker (service-worker.js)
 * Estratégia offline-first segura para ativos estáticos do aplicativo.
 * Não armazena fotos do usuário nem requisições externas.
 */

const CACHE_VERSION = 'coloraid-static-v8';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-192.svg',
  './assets/icons/icon-512.svg',
  './css/variables.css',
  './css/style.css',
  './css/components.css',
  './css/home.css',
  './css/camera.css',
  './css/picker.css',
  './css/colors.css',
  './css/responsive.css',
  './js/app.js',
  './js/navigation.js',
  './js/camera.js',
  './js/image-picker.js',
  './js/color-engine.js',
  './js/color-converter.js',
  './js/color-names.js',
  './js/color-storage.js',
  './js/color-views.js',
  './js/favorites.js',
  './js/accessibility.js',
  './js/settings.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navegação de documento: tenta rede primeiro para pegar atualizações e recua para cache offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Ativos estáticos: network-first com atualização de cache e fallback offline,
  // evitando descompasso de versão entre index.html e módulos JS/CSS após atualizações.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request)
          .then((cached) => cached || new Response('Recurso indisponível offline.', { status: 503 }))
      )
  );
});
