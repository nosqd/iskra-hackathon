function offlinePage() {
  const russian = self.navigator.language.toLowerCase().startsWith("ru");
  const language = russian ? "ru" : "en";
  const title = russian ? "Нет подключения к интернету" : "You are offline";
  const message = russian
    ? "Проверьте подключение и повторите попытку."
    : "Check your connection and try again.";
  const retry = russian ? "Повторить" : "Try again";

  return new Response(
    `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="no-referrer">
    <title>${title} · Iskra</title>
    <style>
      :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
      main { box-sizing: border-box; width: min(100%, 30rem); padding: 1.5rem; }
      a { display: inline-block; padding-block: 0.5rem; }
    </style>
  </head>
  <body>
    <main>
      <h1>${title}</h1>
      <p>${message}</p>
      <a href="">${retry}</a>
    </main>
  </body>
</html>`,
    {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    },
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/api(?:\/|$)/.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(offlinePage));
});
