// Page de renvoi dans un vrai Chromium : effacement des restes de l'ancien outil, redirection, service worker.
// Usage : node tests/nettoyage.test.cjs (demande Playwright). Aucun accès au réseau : AgenceManager est simulé.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const RACINE = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const LS = 'rotation-bo-v1';

(async () => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname;
    const f = path.join(RACINE, u.endsWith('/') ? u + 'index.html' : u);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, ok));
  const B = `http://localhost:${srv.address().port}`;
  const nav = await chromium.launch();

  // Ouvre la page avec un stockage donné ; rend la page, et si elle est partie vers AgenceManager.
  async function ouvrir(stock) {
    const ctx = await nav.newContext({ acceptDownloads: true });
    const p = await ctx.newPage();
    const erreurs = []; p.on('console', m => m.type() === 'error' && erreurs.push(m.text())); p.on('pageerror', e => erreurs.push(String(e)));
    await p.route('https://**', r => r.fulfill({ contentType: 'text/html', body: 'AM' }));
    await p.goto(B + '/README.md');
    await p.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, { 'am:theme': 'sombre', ...stock });
    await p.goto(B + '/').catch(() => {});
    await p.waitForTimeout(500);
    const parti = () => p.url() === 'https://elone693-jpg.github.io/agence-manager/#/backoffice';
    const cles = async () => (await ctx.storageState()).origins.find(o => o.origin === B)?.localStorage.map(x => x.name).sort() ?? [];
    return { ctx, p, parti, cles, erreurs };
  }
  const cle = { [LS + '-gh']: '{"token":"FAUX"}' };
  const donnees = meta => ({ [LS]: JSON.stringify({ equipe: { c1: { nom: 'Test' } }, __meta: meta }), [LS + '-ui']: '{}', [LS + '-moi']: 'c1' });

  {
    const t = await ouvrir({});
    assert.ok(t.parti(), 'navigateur neuf : redirigé'); assert.deepEqual(t.erreurs, []); await t.ctx.close();
  }
  {
    const t = await ouvrir({ ...cle, ...donnees({ dirty: false }) });
    assert.ok(t.parti()); assert.deepEqual(await t.cles(), ['am:theme'], 'tout effacé, sauf le stockage d\'AgenceManager'); await t.ctx.close();
  }
  for (const [nom, stock] of [['non envoyées', donnees({ dirty: true })], ['illisibles', { [LS]: '{cassé' }], ['sans état', donnees(undefined)]]) {
    const t = await ouvrir({ ...cle, ...stock });
    assert.ok(!t.parti(), `${nom} : pas de redirection`);
    const c = await t.cles();
    assert.ok(!c.includes(LS + '-gh'), `${nom} : clé effacée`); assert.ok(c.includes(LS), `${nom} : données gardées`);
    await t.p.click('#effacer');
    assert.ok((await t.cles()).includes(LS), `${nom} : pas d'effacement sans confirmation`);
    const [dl] = await Promise.all([t.p.waitForEvent('download'), t.p.click('#telecharger')]);
    assert.equal(fs.readFileSync(await dl.path(), 'utf8'), stock[LS], `${nom} : copie fidèle`);
    await t.p.check('#confirmer'); await t.p.click('#effacer'); await t.p.waitForTimeout(300);
    assert.ok(t.parti()); assert.deepEqual(await t.cles(), ['am:theme']); assert.deepEqual(t.erreurs, []);
    await t.ctx.close();
  }
  {
    const ctx = await nav.newContext(); const p = await ctx.newPage(); await p.goto(B + '/README.md');
    const r = await p.evaluate(async () => {
      for (const k of ['am-1', 'autre-app', 'rbo-vieux']) await caches.open(k);
      await navigator.serviceWorker.register('/sw.js');
      for (let i = 0; i < 50 && (await navigator.serviceWorker.getRegistrations()).length; i++) await new Promise(f => setTimeout(f, 100));
      return { caches: (await caches.keys()).sort(), inscrits: (await navigator.serviceWorker.getRegistrations()).length };
    });
    assert.deepEqual(r, { caches: ['am-1', 'autre-app'], inscrits: 0 }, 'service worker : seuls les caches rbo- partent, puis désinscription');
    await ctx.close();
  }
  await nav.close(); srv.close();
  console.log('OK : 6 scénarios');
})().catch(e => { console.error(e); process.exit(1); });
