// node test/shots.js <uitmap> <licht|donker> [breedte]: schermafdruk van elk scherm + controle op fouten, breedte en kleine raakvlakken
const { chromium } = require('playwright'), path = require('path');
(async () => { const [, , uit, th = 'licht', w = 390] = process.argv; require('fs').mkdirSync(uit, { recursive: true });
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: +w, height: 844 }, colorScheme: th === 'donker' ? 'dark' : 'light', hasTouch: true, isMobile: true });
  const R = [['2027-01-05', 'vandaag week week-smaken week-draden koken koken-zondag koken-woensdag recept-oats recept-smoothie recept-baked-oats recept-pannenkoeken recept-weekendlunch recept-pasta recept-kip-oven boodschappen meterstand instellingen'], ['2026-12-29', 'vandaag'], ['2027-01-10', 'vandaag'], ['2027-02-20', 'vandaag meterstand'], ['2027-06-02', 'vandaag']];
  for (const [d, rs] of R) for (const r of rs.split(' ')) { const p = await c.newPage(), f = []; p.on('pageerror', e => f.push(e.message)); p.on('console', m => m.type() === 'error' && f.push(m.text())); await p.goto('file://' + path.resolve(__dirname, '../dist/schakelschema.html') + '?dag=' + d + '#' + r); await p.waitForTimeout(350);
    const x = await p.evaluate(() => ({ breed: document.documentElement.scrollWidth - innerWidth, leeg: document.querySelectorAll('.art.leeg').length, klein: [...document.querySelectorAll('button,a,input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5 && !(e.type === 'checkbox') && !e.closest('p,li p,.noot'); }).length }));
    console.log(d, r, JSON.stringify(x), f.join('|')); await p.screenshot({ path: `${uit}/${d}-${r}.png`, fullPage: true }); await p.close(); }
  await b.close(); })();
