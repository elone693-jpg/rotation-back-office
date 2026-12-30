// Service worker de fin de vie : l'ancien outil est fermé. Il remplace celui resté sur les appareils,
// efface les caches de l'outil, puis se désinscrit. Ne pas supprimer ce fichier : un appareil qui
// n'est pas revenu depuis la fermeture doit encore pouvoir le recevoir.
// caches.keys() liste les caches de tous les sites de la même origine : ne toucher qu'aux « rbo- ».
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k.startsWith('rbo-')).map(k => caches.delete(k))))
    .then(() => self.registration.unregister()));
});
