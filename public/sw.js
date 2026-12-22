// Keep the former worker URL available for browsers with an existing registration.
// New pages do not register this script. It never intercepts requests or reloads tabs.
const scope = new URL(self.registration.scope)
const local = ['localhost', '127.0.0.1', '[::1]'].includes(scope.hostname)
if (
  scope.origin === self.location.origin &&
  (scope.pathname === '/jt-atlas/' || (local && scope.pathname === '/'))
) {
  self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
  self.addEventListener('activate', (event) => event.waitUntil(retire()))
}

async function retire() {
  const prefix = 'jt-atlas:public:v1:' + scope.pathname + ':'
  try {
    const names = await self.caches.keys()
    const books = names.filter((name) => name === prefix + 'catalog' || name.startsWith(prefix + 'files:'))
    await Promise.allSettled(books.map((name) => self.caches.delete(name)))
  } catch {
    // Some browser settings disable Cache Storage. Retire the worker anyway.
  }
  await self.registration.unregister()
}
