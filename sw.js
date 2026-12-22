// Faz o app abrir mesmo sem internet (só funciona com o app publicado).
// Tenta a internet primeiro, para você receber as atualizações; se falhar, usa a cópia guardada.
const CACHE = "treinos-v1";
const ARQUIVOS = ["./","index.html","style.css","app.js","musculos.js","plano.js","temporizador.js","manifest.webmanifest","icone-180.png","icone-192.png","icone-512.png"];

self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARQUIVOS)));
});

self.addEventListener("fetch", evento => {
  const pedido = evento.request;
  if (pedido.method !== "GET" || !pedido.url.startsWith(self.location.origin)) return;
  evento.respondWith(
    fetch(pedido)
      .then(resposta => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then(cache => cache.put(pedido, copia));
        }
        return resposta;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(pedido)) || cache.match(pedido, { ignoreSearch: true });
      })
  );
});
