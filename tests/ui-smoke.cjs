// Humo de interfaz (OPCIONAL, no forma parte de `npm test`).
// Levanta un servidor estático propio, abre el juego en Chromium, recorre todas las pantallas,
// simula una temporada completa con el botón "Simular fecha" y falla si aparece algún error en la consola.
// Requiere Playwright instalado (solo herramienta de desarrollo, el juego no lo necesita):
//   node tests/ui-smoke.cjs [temporadas=1] [captura.png]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SEASONS = Number(process.argv[2] || 1);
const SHOT = process.argv[3] || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `http://localhost:${server.address().port}/index.html?sinintro`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  let alerts = 0;
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`); });
  page.on('dialog', async (d) => { alerts += 1; errors.push(`[diálogo del navegador] ${d.message()}`); await d.accept(); });

  const visitAllViews = async () => {
    const labels = await page.$$eval('#main-nav button', (b) => b.map((x) => x.textContent.trim()));
    for (const label of labels) {
      await page.click(`#main-nav button:has-text("${label}")`);
      if ((await page.textContent('#view-root')).trim().length < 20) errors.push(`[vista vacía] ${label}`);
      // Pestañas secundarias de la sección (Jornada/Calendario, Primera/Segunda/Copa…).
      const subs = await page.$$eval('.subtab', (b) => b.map((x) => x.textContent.trim()));
      for (const sub of subs) {
        await page.click(`.subtab:has-text("${sub}")`);
        if ((await page.textContent('#view-root')).trim().length < 20) errors.push(`[vista vacía] ${label} › ${sub}`);
      }
    }
    return labels.length;
  };

  await page.goto(url);
    // Pantalla de inicio → selección de club (un club de Segunda) → nombre de mánager → empezar.
  await page.waitForSelector('[data-action="title-new"]');
  await page.click('[data-action="title-new"]');
  await page.waitForSelector('#ng-manager');
  if (!(await page.isDisabled('[data-action="manager-next"]'))) errors.push('[manager] «Continuar» debería estar desactivado sin nombre');
  await page.fill('#ng-manager', 'Prueba <b>');
  await page.click('[data-action="manager-next"]');
  await page.waitForSelector('.club-card');
  await page.click('[data-division="2"]');
  await page.click('.club-card[data-club="d2-3"]');
  await page.click('[data-action="start-game"]');
  await page.waitForSelector('#main-nav button');
  if (!(await page.textContent('#gh-manager')).includes('Prueba <b>')) errors.push('[manager] el nombre no sale en la cabecera');
  if (await page.isHidden('#review-banner')) errors.push('[falta aviso] LISTA PENDIENTE DE REVISIÓN no visible');
  const views = await visitAllViews();
  const startSeason = await page.textContent('#season-label');
  let clicks = 0;
  let recaps = 0;
  let digests = 0;
  // Resumen animado de la fecha: lo saltamos como lo haría un jugador con prisa y comprobamos que se construye.
  const dismissRecap = async () => {
    if (!(await page.$('.recap-overlay'))) return;
    if (await page.$('.dg-card')) { digests += 1; if ((await page.$$eval('.dg-row', (n) => n.length)) < 1) errors.push('[resumen europeo] sin partidos'); await page.click('#recap-close'); return; }
    recaps += 1;
    if (await page.$('#recap-skip:not([hidden])')) await page.click('#recap-skip');
    if (!(await page.$$eval('.recap-score strong', (n) => n.length === 2))) errors.push('[resumen] marcador incompleto');
    await page.click('#recap-close');
  };
  // Partido en directo con retransmisión («Ver partido»): debe llegar solo hasta el final.
  await page.click('#main-nav button:first-child');
  await page.click('[data-action="live-start"]');
  await page.click('[data-action="live-watch"]');
  await page.waitForSelector('[data-action="live-finish"]', { timeout: 120000 });
  if (!(await page.$('.live-bar'))) errors.push('[directo] falta la barra de minutos');
  await page.click('[data-action="live-finish"]');
  for (let target = 1; target <= SEASONS; target += 1) {
    const before = await page.textContent('#season-label');
    while ((await page.textContent('#season-label')) === before) {
      await page.click('#main-nav button:first-child');
      await page.click('[data-action="simulate"]');
      await dismissRecap();
      clicks += 1;
      if (clicks > 400 * SEASONS) { errors.push('[bucle] la temporada no termina'); break; }
    }
  }
  await visitAllViews();
  // «Continuar»: varias fechas seguidas sin errores.
  await page.click('#main-nav button:first-child');
  if (await page.$('[data-action="simulate-many"]')) { await page.click('[data-action="simulate-many"]'); await dismissRecap(); }
  // Móvil (390 px): ninguna pantalla debe desbordar horizontalmente.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const label of await page.$$eval('#main-nav button', (b) => b.map((x) => x.textContent.trim()))) {
    await page.click(`#main-nav button:has-text("${label}")`);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (wide) errors.push(`[desborda en móvil] ${label}`);
  }
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.click('#main-nav button:first-child');
  if (SHOT) await page.screenshot({ path: SHOT });
  const endSeason = await page.textContent('#season-label');
  await browser.close();
  server.close();

  console.log(JSON.stringify({ views, clicks, recaps, digests, alerts, startSeason, endSeason, errors: [...new Set(errors)] }, null, 2));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); server.close(); process.exit(2); });
