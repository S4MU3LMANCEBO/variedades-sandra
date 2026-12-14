
const CACHE_NAME = "sandra-variedades-v1";

const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./img/logo.jpg",
    "./img/icon-192.png",
    "./img/icon-512.png"
];

// INSTALACIÓN

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(FILES_TO_CACHE);
            })
            .then(() => self.skipWaiting())
    );
});

// ACTIVACIÓN

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => {
                return Promise.all(
                    keys
                        .filter(key =>
                            key.startsWith("sandra-variedades-") &&
                            key !== CACHE_NAME
                        )
                        .map(key => caches.delete(key))
                );
            })
            .then(() => self.clients.claim())
    );
});

// FUNCIONAMIENTO CON Y SIN INTERNET

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") {
        return;
    }

    if (!event.request.url.startsWith("http")) {
        return;
    }

    event.respondWith(

        fetch(event.request)

            .then(response => {

                if (response.ok || response.type === "opaque") {

                    const copy = response.clone();

                    caches.open(CACHE_NAME)
                        .then(cache => {
                            return cache.put(event.request, copy);
                        })
                        .catch(console.error);
                }

                return response;
            })

            .catch(async () => {

                const cached = await caches.match(event.request);

                if (cached) {
                    return cached;
                }

                if (event.request.mode === "navigate") {
                    const fallback = await caches.match("./index.html");

                    if (fallback) {
                        return fallback;
                    }
                }

                return new Response("Recurso no disponible sin conexión", {
                    status: 503,
                    headers: {
                        "Content-Type": "text/plain; charset=utf-8"
                    }
                });
            })
    );
});
