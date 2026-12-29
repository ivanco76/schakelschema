// node test/logica.js [pad/naar/schakelschema.html]: herhaalbare test van de logica (datums, dimmer, weeghulp, opslag, timers, cloud, routes, XSS)
const path = require('path');
let pw; try { pw = require('playwright'); } catch { pw = require(path.join(path.dirname(process.execPath), '../lib/node_modules/playwright')); }
const BESTAND = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '../dist/schakelschema.html')), LS = 'schakelschema.v1';
let ok = 0; const fouten = [];
const gelijk = (naam, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) ok++; else { fouten.push(naam); console.log('FOUT  ' + naam + '\n      kreeg    ' + String(x).slice(0, 300) + '\n      verwacht ' + String(y).slice(0, 300)); } };
const waar = (naam, x) => gelijk(naam, !!x, true);

/* onafhankelijke datumrekening in UTC, los van de app */
const plus = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10), dow = s => new Date(s + 'T00:00:00Z').getUTCDay();
const verschil = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, ma = s => plus(s, -((dow(s) + 6) % 7));
const DAGEN = []; for (let d = '2026-12-28'; d <= '2027-06-05'; d = plus(d, 1)) DAGEN.push(d);

let br;
/* o: tz, dag (?dag=), klok (echte tijd, bv. 2027-01-05T10:00:00), hash, ls (tekst of object), init (functie voor de app start), arg */
async function open(o = {}) {
  const c = o.ctx || await br.newContext({ timezoneId: o.tz || 'Europe/Brussels', viewport: { width: 390, height: 844 }, locale: 'nl-BE' }), p = await c.newPage(); p.fout = [];
  p.on('pageerror', e => p.fout.push(e.message)); p.on('console', m => m.type() === 'error' && p.fout.push(m.text()));
  if (o.klok) await p.clock.install({ time: new Date(o.klok) });
  await p.addInitScript(() => { window.xss = 0; });
  /* vooraf vullen vanaf een andere file://-pagina (zelfde opslag), zodat herladen echt test wat de app bewaarde */
  if (o.ls !== undefined) { await p.goto('file://' + __filename); await p.evaluate(([k, v]) => localStorage.setItem(k, v), [LS, typeof o.ls === 'string' ? o.ls : JSON.stringify(o.ls)]); }
  if (o.init) await p.addInitScript(o.init, o.arg);
  await p.goto(BESTAND + (o.dag ? '?dag=' + o.dag : '') + '#' + (o.hash || 'vandaag')); return p;
}
const klaar = async (naam, p) => { gelijk(naam + ': geen paginafouten', p.fout, []); await p.context().close(); };
const e = (v, t = 1000) => ({ v, t });
const naar = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(60); };

const T = {
  async 'alle dagen'() {
    const p = await open({ dag: '2027-01-05' });
    const R = await p.evaluate(D => D.map(s => ({ s, d: App.dag(s), t: App.taken(s), sm: App.smaak(s), ma: App.maandagVan(s), v: App.verschil('2026-12-28', s), pl: App.plus(s, 1), tekst: App.datumTekst(s) })), DAGEN);
    const M = { rust: ['ontbijt', 'lunch', 'snack', 'avond'], training: ['ontbijt', 'lunch', 'avond', 'training', 'snack'], zondag: ['water', 'training', 'ontbijt', 'lunch', 'snack', 'avond'] };
    const KC = [1990, 1735, 1995, 1725, 1995, 1815, 1955], EI = [175, 169, 177, 170, 177, 164, 176], SM = ['italiaans', 'kerrie', 'mexicaans', 'wok'];
    R.forEach((r, i) => {
      const d = dow(r.s), type = d === 0 ? 'zondag' : d === 2 || d === 4 ? 'training' : 'rust', f = r.s < '2027-01-04' ? 'voor' : r.s <= '2027-02-04' ? 'plan' : r.s <= '2027-05-31' ? 'na' : 'klaar';
      gelijk(r.s + ' datum', [r.ma, r.v, r.pl], [ma(r.s), i, plus(r.s, 1)]);
      gelijk(r.s + ' dag', [r.d.type, r.d.fase, r.d.kcal, r.d.eiwit, r.d.momenten.map(m => m.id)], [type, f, KC[d], EI[d], M[type]]);
      waar(r.s + ' tijden oplopend', r.d.momenten.every((m, j, a) => !j || (m.uur ?? 0) > (a[j - 1].uur ?? 0)));
      const g = (id, naam) => r.d.momenten.find(m => m.id === id).porties.find(x => x[2] === naam)?.[1];
      gelijk(r.s + ' porties', [g('lunch', 'rijst'), g('avond', 'aardappelen') ?? null], [d === 0 || type === 'training' ? 200 : 110, [225, 195, 345, 195, 345, 195, null][d]]);
      const w = verschil('2027-01-04', ma(r.s)) / 7; gelijk(r.s + ' smaak', r.sm, w >= 0 && w < 4 ? [SM[w]] : []);
      const t = []; if (f !== 'voor' && f !== 'klaar') t.push('wegen'); if (f !== 'voor') { if (d === 3) t.push('pollak', 'prep-wo'); if (d === 2) t.push('ontdooi'); } if (r.s >= '2027-01-02') { if (d === 6) t.push('lijst'); if (d === 0) t.push('prep-zo'); }
      gelijk(r.s + ' taken', r.t.map(x => x.id), t);
      const det = { '2027-01-04': 2, '2027-02-04': 2, '2027-05-31': 2, '2027-01-11': 1, '2027-01-18': 1, '2027-01-25': 1, '2027-02-01': 1 }[r.s] || 0, dt = r.t.find(x => x.id === 'wegen')?.detail || '';
      gelijk(r.s + ' meetdag', dt.includes('vetpercentage') ? 2 : dt ? 1 : 0, det);
    });
    await klaar('alle dagen', p);
  },
  async 'extra kcal'() {
    for (const nu of ['2027-01-05', '2027-02-05', '2027-02-11', '2027-02-12', '2027-03-27', '2027-03-28', '2027-05-31']) {
      const p = await open({ dag: nu }), eerst = '2027-02-05';
      for (const st of [null, '2027-02-04', '2027-02-05', '2027-02-19', nu]) {
        const kreeg = await p.evaluate(([D, s]) => { App.set('stabiel', s); return D.map(App.extraKcal); }, [DAGEN, st]);
        gelijk('extraKcal op ' + nu + ', stabiel ' + st, kreeg, DAGEN.map(s => { if (s < eerst || s > '2027-05-31') return 0; let d = s; const top = nu < eerst ? eerst : nu; if (d > top) d = top; if (st && st < d) d = st < eerst ? eerst : st; return Math.min(600, 150 * (Math.floor(verschil(eerst, d) / 7) + 1)); }));
      }
      await klaar('extra ' + nu, p);
    }
  },
  async 'tijdzones, zomertijd en middernacht'() {
    for (const tz of ['Europe/Brussels', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata', 'America/Santiago', 'Australia/Lord_Howe']) {
      const p = await open({ tz }); const r = await p.evaluate(D => D.map(s => [App.plus(s, 1), App.dow(s), App.maandagVan(s), App.verschil('2026-12-28', s), App.iso(App.dat(s))]), DAGEN);
      gelijk('datums in ' + tz, r, DAGEN.map((s, i) => [plus(s, 1), dow(s), ma(s), i, s])); await klaar(tz, p);
    }
    for (const [utc, wil] of [['2027-03-27T22:59:30Z', '2027-03-27'], ['2027-03-27T23:00:30Z', '2027-03-28'], ['2027-03-28T01:30:00Z', '2027-03-28'], ['2027-03-28T21:59:30Z', '2027-03-28'], ['2027-03-28T22:00:30Z', '2027-03-29']]) { const p = await open({ klok: utc }); gelijk('Brussel ' + utc, await p.evaluate(() => App.vandaag()), wil); await klaar(utc, p); }
    /* app blijft zichtbaar open over middernacht (23u59 plaatselijke tijd), op elk scherm */
    for (const h of ['vandaag', 'week', 'boodschappen', 'meterstand', 'recept-weekendlunch']) {
      const p = await open({ klok: '2027-01-08T22:59:50Z', hash: h }); const voor = await p.evaluate(() => { document.querySelector('.scherm').id = 'oud'; return App.vandaag(); });
      await p.clock.runFor(15000); gelijk('middernacht hertekent ' + h, [voor, await p.evaluate(() => [App.vandaag(), !!document.querySelector('#oud')])], ['2027-01-08', ['2027-01-09', false]]); await klaar('middernacht ' + h, p);
    }
    /* typen wordt bij middernacht niet onderbroken en het gewicht komt op de dag die je zag */
    const p = await open({ klok: '2027-01-05T22:59:50Z' }); await p.focus('#v-gewicht'); await p.clock.runFor(15000); waar('invoer blijft staan', await p.evaluate(() => document.activeElement?.id === 'v-gewicht')); await p.fill('#v-gewicht', '80,5'); gelijk('gewicht op getoonde dag', await p.evaluate(() => App.wegingen()), [['2027-01-05', 80.5]]);
    await p.evaluate(() => document.activeElement.blur()); await p.clock.runFor(3000); waar('na het typen toch de nieuwe dag', (await p.textContent('.kop')).includes('6 januari')); await klaar('typen', p);
    /* terug uit de achtergrond op een andere dag */
    const q = await open({ klok: '2027-01-05T10:00:00Z' }); await q.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => window.weg, configurable: true })); await q.evaluate(() => { window.weg = true; document.dispatchEvent(new Event('visibilitychange')); });
    await q.clock.fastForward(864e5); await q.evaluate(() => { window.weg = false; document.dispatchEvent(new Event('visibilitychange')); }); waar('dagwissel na achtergrond', (await q.textContent('.kop')).includes('6 januari')); await klaar('achtergrond', q);
  },
  async 'dimmer'() {
    const W = { '-1': { r: [200, 55, 200, 55, 200, 55, 55], a: [225, 95, 345, 95, 345, 95, 0], lijst: ['290 g', '1,3 kg'] }, 0: { r: [200, 110, 200, 110, 200, 110, 110], a: [225, 195, 345, 195, 345, 195, 0], lijst: ['370 g', '1,6 kg'] }, 1: { r: [255, 110, 255, 110, 255, 110, 110], a: [325, 195, 445, 195, 445, 195, 0], lijst: ['430 g', '1,9 kg'] } };
    for (const k of [-1, 0, 1]) {
      const w = W[k], p = await open({ dag: '2027-01-05', ls: { dimmer: e(k) } }), N = 'dimmer ' + k + ' ';
      const tekst = async s => (await p.locator(s).allInnerTexts()).join(' ').replace(/[\s\u00a0]+/g, ' ');
      gelijk(N + 'functies', await p.evaluate(() => [[0, 1, 2, 3, 4, 5, 6].map(App.rijstBereid), [0, 1, 2, 3, 4, 5, 6].map(App.aardBereid)]), [w.r, w.a]);
      const pr = await p.evaluate(() => ['zo', 'wo'].map(x => App.prep(x)).map(P => [P.boxen.map(b => [b.id, b.kh.doel]), P.producten.map(q => [q.id, q.rauw])]));
      const DD = { ma: 1, di: 2, wo: 3, do: 4, vr: 5 }; pr.forEach(P => P[0].forEach(([id, doel]) => gelijk(N + 'doos ' + id, doel, (id.endsWith('l') ? w.r : w.a)[DD[id.slice(0, 2)]])));
      /* kook je rauw volgens het schema, dan koop je exact evenveel: prep + weekend = lijst */
      const rauw = id => pr.reduce((a, P) => a + P[1].find(x => x[0] === id)[1], 0), L = await p.evaluate(() => Object.fromEntries(App.boodschappen().map(i => [i.id, i.q])));
      const rr = d => (d === 0 ? 70 : 40) + (k === -1 && d ? -20 : k === 1 && !d ? 20 : 0);
      gelijk(N + 'rijst en aardappelen kloppen met de lijst', [rauw('rijst') + rr(0) + rr(6), rauw('aardappelen') + 300 + (k === 1 ? 100 : 0)], [L.rijst, L.aardappelen]);
      for (let i = 0; i < 7; i++) { const s = plus('2027-01-04', i), d = dow(s); await naar(p, 'vandaag-' + s); const t = await p.evaluate(x => App.dag(x).momenten.flatMap(m => m.porties || []).filter(x => ['rijst', 'aardappelen'].includes(x[2])).map(x => x[1]), s); gelijk(N + 'vandaag ' + s, t, [w.r[d], ...(d === 6 ? [] : [w.a[d]])]); await p.evaluate(() => document.querySelectorAll('[data-open][aria-expanded=false]').forEach(b => b.isConnected && b.click())); if (s !== '2027-01-05') waar(N + 'zichtbaar op vandaag ' + s, (await tekst('.scherm')).includes(w.r[d] + ' g rijst')); }
      await naar(p, 'week'); for (const [kr, r, a] of [['rust', w.r[1], w.a[1]], ['training', w.r[2], w.a[2]], ['zondag', w.r[0], w.a[0]]]) { await p.click(`[data-kring=${kr}]`); const t = await tekst(`[data-lijn=${kr}]`), anders = k === -1 ? kr === 'rust' : k === 1 && kr !== 'rust'; gelijk(N + 'week ' + kr, [t.includes('Met jouw dimmer: ' + r + ' g rijst'), t.includes('Met jouw dimmer: ' + a + ' g aardappelen')], [anders, anders]); }
      for (const [h, P] of [['koken-zondag', pr[0]], ['koken-woensdag', pr[1]]]) { await naar(p, h); const t = await tekst('.rauw'), dz = await tekst('.dozen'); for (const id of ['rijst', 'aardappelen']) waar(N + h + ' rauw ' + id, t.includes(P[1].find(x => x[0] === id)[1] + ' g')); for (const [id, doel] of P[0]) waar(N + h + ' doos ' + id, dz.includes(doel + ' g ' + (id.endsWith('l') ? 'rijst' : 'aardappelen'))); }
      await naar(p, 'recept-weekendlunch'); for (const [v, d] of [['za', 6], ['zo', 0]]) { await p.click(`[data-dag=${v}]`); const t = await tekst('[data-tabel]'); gelijk(N + 'recept ' + v, [t.includes(rr(d) + ' g'), t.includes(w.r[d] + ' g')], [true, true]); if (v === 'zo') waar(N + 'recept noot', (await tekst('[data-noot]')).includes(w.r[0] + ' g rijst')); }
      await naar(p, 'recept-kip-oven'); const ko = await tekst('[data-tabel]'); waar(N + 'kip-oven', ko.includes((k === 1 ? 400 : 300) + ' g') && ko.includes(w.a[0] + ' g'));
      await naar(p, 'boodschappen'); gelijk(N + 'boodschappen', await p.evaluate(() => ['rijst', 'aardappelen'].map(i => document.querySelector(`[data-id=${i}]`).closest('label').querySelector(':scope > b').textContent)), w.lijst);
      await naar(p, 'instellingen'); const ef = await tekst('.effect'); waar(N + 'instellingen', [w.r[1], w.r[2], w.a[1], w.a[2], w.a[0]].every(x => ef.includes(x + ' g')));
      await klaar(N, p);
    }
  },
  async 'weeghulp'() {
    const p = await open({ dag: '2027-01-03' });
    const slecht = await p.evaluate(() => {
      const uit = []; let n = 0;
      for (const dim of [-1, 0, 1]) for (const snel of [false, true]) for (const w of ['zo', 'wo']) {
        App.set('dimmer', dim); const d = App.prepDatum(w); App.set('sneller.' + d, snel);
        for (const id of App.prep(w).producten.map(q => q.id)) for (const g of [1, 7, 131, 201, 257, 333, 419.5, 420, 520, 521, 523, 547.4, 603, 721, 1234]) {
          App.set('gewogen.' + d + '.' + id, g); const q = App.prep(w).producten.find(x => x.id === id), v = Object.values(q.perBox), som = v.reduce((a, b) => a + b, 0), wil = Math.round(Math.max(0, g - q.vooraf)); n++;
          if (som !== wil || v.some(x => x < 0 || !Number.isInteger(x)) || v.length !== q.boxen.length || (!q.delen && Math.max(...v) - Math.min(...v) > 1)) uit.push([dim, snel, w, id, g, som, wil]);
          App.set('gewogen.' + d + '.' + id, null);
        }
        /* bereid gewicht zoals verwacht -> elk doosje dicht bij zijn doel */
        for (const q of App.prep(w).producten) { App.set('gewogen.' + d + '.' + q.id, q.bereid); }
        const P = App.prep(w); for (const b of P.boxen) for (const x of [b.ei, b.kh, b.gr]) if (x.doel && Math.abs(x.g - x.doel) > Math.max(6, x.doel * .04)) uit.push(['doel', dim, snel, b.id, x]);
        for (const q of P.producten) App.set('gewogen.' + d + '.' + q.id, null);
        if (w === 'zo') { const kip = P.producten[0], r = P.producten.find(x => x.id === 'rijst'); if (kip.vooraf !== (snel ? 130 : 0) || r.vooraf !== (snel ? App.rijstBereid(0) : 0) || kip.rauw !== (snel ? 900 : 720)) uit.push(['vooraf', dim, snel]); }
      }
      return { uit: uit.slice(0, 5), aantal: uit.length, getest: n > 1000 };
    });
    gelijk('som van doosjes = gewogen totaal', slecht, { uit: [], aantal: 0, getest: true });
    await p.evaluate(() => { App.set('dimmer', 0); App.set('sneller.2027-01-03', false); }); await naar(p, 'koken-zondag');
    for (const [in_, g] of [['521', 521], ['1.234', 1234], ['0,520', 520], ['0,52 kg', 520], ['520,5', 520.5], ['abc', null], ['-5', null], ['', null], ['0', null]]) { await p.fill('[data-weeg=kip]', in_); gelijk('weegveld ' + in_, await p.evaluate(() => App.get('gewogen.2027-01-03.kip')), g); }
    await p.fill('[data-weeg=kip]', '1300'); await p.click('.sneller'); gelijk('sneller in beeld', (await p.locator('[data-p=kip] .porties b').allInnerTexts()).join(), '293 g,293 g,292 g,292 g'.split(',').join()); gelijk('som in beeld', await p.evaluate(() => App.$$('[data-p=kip] .porties b').reduce((a, b) => a + parseInt(b.textContent), 0)), 1170);
    await klaar('weeghulp', p);
  },
  async 'boodschappen'() {
    for (const [d, wil] of [['2026-12-29', '01-04'], ['2027-01-01', '01-04'], ['2027-01-03', '01-04'], ['2027-01-04', '01-04'], ['2027-01-07', '01-04'], ['2027-01-08', '01-11'], ['2027-01-09', '01-11'], ['2027-01-10', '01-11'], ['2027-01-11', '01-11'], ['2027-03-28', '03-29'], ['2027-05-30', '05-31'], ['2027-06-05', '05-31']]) {
      const p = await open({ dag: d, hash: 'boodschappen' }); await p.click('.vink[data-id=kip]', { force: true }); gelijk('weekkeuze ' + d, await p.evaluate(() => App.keys('lijst.2').filter(k => k.endsWith('.kip'))), ['lijst.2027-' + wil + '.kip']); await klaar('lijst ' + d, p);
    }
    const p = await open({ dag: '2027-01-05' });
    const r = await p.evaluate(() => { const u = {}; App.set('ontbijt.standaard', 'smoothie'); App.set('ontbijt.2027-01-05', 'baked-oats'); App.set('ontbijt.2027-01-06', 'oats'); for (const n of [1, 2, 3, 4]) for (const o of [false, true]) u[n + '-' + o] = Object.fromEntries(App.boodschappen({ personen: n, ontbijt: o, maandag: '2027-01-04' }).map(i => [i.id, i.q])); return u; });
    /* 4 smoothies, 1 baked oats, 1 oats, zondag pannenkoeken */
    const B = { melk: 4 * 250 + 80 + 150, whey: 180, havermout: 5 * 40 + 50 + 60, ontbijtfruit: 7 * 150, pindakaas: 50, chia: 50, bakpoeder: 1, kaas: 2250 + 100 + 100 + 200, eieren: 3 + 1 + 2, olie: 80 };
    for (const n of [1, 2, 3, 4]) { const b = r['1-false'], m = r[n + '-true']; for (const id in b) gelijk(`lijst x${n} ${id}`, r[n + '-false'][id], b[id] * n); for (const id in B) gelijk(`ontbijt x${n} ${id}`, m[id], B[id] * n); gelijk('geen NaN x' + n, Object.values(m).every(Number.isFinite), true); }
    await klaar('personen x ontbijt', p);
  },
  async 'wegingen en getallen'() {
    const p = await open({ dag: '2027-01-20' });
    gelijk('gemiddelden', await p.evaluate(() => { App.set('gewicht.2027-01-03', 90); App.set('gewicht.2027-01-04', 80); for (let i = 5; i <= 11; i++) App.set('gewicht.2027-01-' + String(i).padStart(2, '0'), 70 + i); App.set('gewicht.2027-01-06', null); const m = s => { const x = App.meting(s); return [x.kg == null ? null : +x.kg.toFixed(3), x.auto, x.n]; }; const u = [m('2027-01-04'), m('2027-01-11'), m('2027-01-18'), m('2027-02-04')]; App.set('meter.2027-01-11.kg', 77.7); u.push(m('2027-01-11')); return u; }),
      [[80, true, 1], [+((80 + 75 + 77 + 78 + 79 + 80) / 6).toFixed(3), true, 6], [81, true, 1], [null, false, 0], [77.7, false, 6]]);
    gelijk('lees', await p.evaluate(() => ['80,4', '80.4', ' 1 234,5 ', '5,', ',5', '', '   ', null, undefined, '-3', '1,2,3', '1e3', 'abc', '80kg', '.', ',', '0', 'Infinity', '9'.repeat(400)].map(App.lees)), [80.4, 80.4, 1234.5, 5, .5, null, null, null, null, null, null, null, null, null, null, null, 0, null, null]);
    gelijk('nr', await p.evaluate(() => [[0], [999], [1000], [1234567], [-1234.5, 1], [999.95, 1], [-.04, 1], [0, 2]].map(x => App.nr(...x))), ['0', '999', '1.000', '1.234.567', '−1.234,5', '1.000,0', '0,0', '0,00']);
    gelijk('kaal', await p.evaluate(() => [[0], [10], [100], [10.5], [10.25], [1000], [1200.1], [520, 0], [-2.5]].map(x => App.kaal(...x))), ['0', '10', '100', '10,5', '10,25', '1.000', '1.200,1', '520', '−2,5']);
    gelijk('hoev', await p.evaluate(() => [[null, 'g'], [0, 'g'], [15, 'g'], [999, 'g'], [1000, 'g'], [3750, 'g'], [1250, 'ml'], [2.5, 'g'], [3, 'st'], [.5, 'tl'], [1, 'tl'], [1.5, 'tl'], [2, 'tl']].map(x => App.hoev(...x))), ['', '0 g', '15 g', '999 g', '1 kg', '3,75 kg', '1,25 l', '2,5 g', '3', '½ tl', '1 tl', '1½ tl', '2 tl']);
    await naar(p, 'meterstand'); await p.fill('[data-weging]', '80,46'); await p.press('[data-weging]', 'Enter'); gelijk('meterstand bewaart 1 decimaal', await p.evaluate(() => App.get('gewicht.2027-01-20')), 80.5);
    for (const f of ['12', '1000', 'abc']) { await p.fill('[data-weging]', f); await p.press('[data-weging]', 'Enter'); gelijk('ongeldig gewicht ' + f, await p.evaluate(() => App.get('gewicht.2027-01-20')), 80.5); }
    await klaar('wegingen', p);
  },
  async 'opslag'() {
    const p = await open({ dag: '2027-01-05', ls: { a: e(1, 5), b: e(2, 9) } });
    gelijk('samenvoegen: nieuwste wint', await p.evaluate(() => { const n = App.importeer(JSON.stringify({ app: 'schakelschema', data: { a: { v: 10, t: 6 }, b: { v: 20, t: 8 }, c: { v: 30, t: 1 }, d: { v: 1 }, e: null, f: 5, g: { v: 1, t: 'x' } } })); return [n, ...'abcdefg'.split('').map(k => App.get(k))]; }), [2, 10, 2, 30, null, null, null, null]);
    for (const t of ['', '{', 'null', '[]', '5', '{"app":"x","data":{}}', '{"app":"schakelschema"}', '{"app":"schakelschema","data":[]}']) waar('import weigert ' + t, await p.evaluate(x => { try { App.importeer(x); return false; } catch { return true; } }, t));
    /* export -> wissen -> terugzetten via de knoppen */
    const kopie = await p.evaluate(() => { App.set('dimmer', 1); App.set('gewicht.2027-01-05', 81.5); return App.exporteer(); });
    await naar(p, 'instellingen'); await p.click('[data-doe=wis]'); await p.click('dialog [data-ja]'); gelijk('gewist', await p.evaluate(() => [App.dimmer(), App.wegingen(), App.keys('')]), [0, [], []]);
    await p.reload(); gelijk('blijft gewist', await p.evaluate(() => App.keys('')), []);
    const zetTerug = async t => { await p.click('[data-doe=terug]'); await p.fill('#i-plak', t); await p.click('[data-zet]'); };
    await zetTerug(kopie); gelijk('teruggezet', await p.evaluate(() => [App.dimmer(), App.wegingen()]), [1, [['2027-01-05', 81.5]]]);
    await p.click('[data-doe=terug]'); await p.fill('#i-plak', '{"app":'); await p.click('[data-zet]'); waar('melding bij kapotte kopie', await p.isVisible('dialog .fout')); await p.click('dialog [data-sluit]');
    /* klok liep ooit voor: latere wijzigingen en een kopie moeten toch winnen */
    const later = Date.now() + 864e7; gelijk('klok achteruit', await p.evaluate(t => { App.importeer(JSON.stringify({ app: 'schakelschema', data: { dimmer: { v: -1, t }, 'gewicht.2027-01-05': { v: 70, t } } })); App.set('dimmer', 0); return JSON.parse(App.exporteer()).data.dimmer.t > t; }, later), true);
    await zetTerug(kopie); gelijk('kopie wint van te late tijd', await p.evaluate(() => [App.dimmer(), App.wegingen()]), [1, [['2027-01-05', 81.5]]]);
    /* twee tabbladen: niets kwijt en de andere tekent bij, ook na het aantikken van een vinkje */
    const q = await open({ ctx: p.context(), dag: '2027-01-06' }); await q.evaluate(() => { const v = document.createElement('input'); v.type = 'checkbox'; App.$('#scherm').after(v); v.focus(); }); await p.evaluate(() => { App.set('dimmer', -1); App.set('ok.2027-01-05.lunch', true); }); await q.waitForTimeout(150);
    gelijk('ander tabblad volgt', [await q.evaluate(() => App.dimmer()), await q.isVisible('.melding')], [-1, true]);
    await q.evaluate(() => App.set('x1', 1)); await p.evaluate(() => App.set('x2', 1)); await p.waitForTimeout(100); gelijk('beide tabbladen bewaard', await p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); return [o.x1?.v, o.x2?.v]; }, LS), [1, 1]); gelijk('fouten tab 2', q.fout, []);
    await klaar('opslag', p);
    /* corrupt */
    const HS = ['vandaag', 'vandaag-2027-01-09', 'week', 'week-smaken', 'week-draden', 'koken', 'koken-zondag', 'koken-woensdag', 'recept-weekendlunch', 'boodschappen', 'meterstand', 'instellingen'];
    const KAPOT = { niets: '', tekst: '{kapot', null: 'null', lijst: '[1]', getal: '5', velden: { dimmer: null, smaak: 5, a: { v: 1 }, timers: { v: [null], t: 1 } },
      types: { dimmer: e('1'), stabiel: e('foo'), timers: e('x'), 'ontbijt.standaard': e('bestaat-niet'), 'ontbijt.2027-01-09': e('constructor'), 'smaak.2027-01-04': e(['constructor']), 'lijst.personen': e('veel'), 'lijst.extra.2027-01-04': e({ a: 1 }), porties: e({}), 'gewicht.onzin': e(80), 'gewicht.2027-01-04': e('zwaar'), 'meter.2027-01-04.kg': e('x'), 'gewogen.2027-01-10.kip': e('x'), 'stap.2027-01-05.recept-weekendlunch': e(5), 'tarra.kip': e({}) } };
    for (const [n, ls] of Object.entries(KAPOT)) for (const dag of ['2027-01-05', '2027-03-01']) { const x = await open({ dag, ls }); for (const h of HS) { await naar(x, h); const t = await x.innerText('.scherm'); waar(`corrupt ${n} ${dag} ${h}`, !/Kortsluiting|NaN|undefined|\[object/.test(t)); } await x.evaluate(() => App.set('dimmer', 1)); await x.reload(); gelijk('corrupt herstelt ' + n, await x.evaluate(() => App.dimmer()), 1); await klaar('corrupt ' + n, x); }
    /* localStorage gooit */
    for (const soort of ['toegang', 'schrijven']) { const x = await open({ dag: '2027-01-05', arg: soort, init: s => { if (s === 'toegang') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('nee', 'SecurityError'); } }); else Storage.prototype.setItem = () => { throw new DOMException('vol', 'QuotaExceededError'); }; } }); await naar(x, 'instellingen'); waar('eerlijke melding meteen, ' + soort, (await x.innerText('.scherm')).includes('Bewaren lukt niet')); await x.evaluate(() => App.set('dimmer', 1)); gelijk('werkt in geheugen, ' + soort, await x.evaluate(() => [App.dimmer(), App.opslagOk()]), [1, false]); await klaar(soort, x); }
  },
  async 'timers'() {
    /* de nagebootste klok tikt ook echt door: 2 s speling */
    const klok = async (naam, x, wil) => { const s = t => { const m = /^(\d+):(\d\d)$/.exec(t); return m ? m[1] * 60 + +m[2] : t; }, k = await x.locator('.klok').allInnerTexts(); waar(naam + ' ' + k, k.length === wil.length && k.every((t, i) => s(t) === s(wil[i]) || Math.abs(s(t) - s(wil[i])) <= 2)); };
    const p = await open({ klok: '2027-01-10T10:00:00Z', hash: 'koken-zondag' }); await p.evaluate(() => { App.startTimer('Rijst', 10); App.startTimer('Kip', 20); }); await p.clock.runFor(60000);
    await klok('loopt', p, ['9:00', '19:00']); await p.reload(); await p.clock.runFor(1000); await klok('na herladen', p, ['8:59', '18:59']);
    /* achtergrond: geen tikken, klok loopt door */
    await p.clock.fastForward(9 * 60000); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await klok('na achtergrond', p, ['Klaar', '9:59']); gelijk('een keer af', await p.evaluate(() => App.timers().map(t => t.af)), [true, false]);
    await p.click('[data-plus] >> nth=0'); gelijk('+1 na afloop', /^(1:00|0:5\d)$/.test((await p.locator('.klok').allInnerTexts())[0]), true); await p.click('[data-weg] >> nth=0'); gelijk('stoppen', await p.locator('.timer span').allInnerTexts(), ['Kip']);
    await p.clock.fastForward(3600000); await p.reload(); await klok('afgelopen tijdens sluiten', p, ['Klaar']); await naar(p, 'week'); gelijk('blijft bij navigatie', await p.locator('.timer').count(), 1); await klaar('timers', p);
    const q = await open({ klok: '2027-03-28T00:50:00Z' }); await q.evaluate(() => App.startTimer('Nacht', 30)); await q.clock.fastForward(20 * 60000); await q.clock.runFor(1000); await klok('timer over zomertijd', q, ['9:59']); await klaar('zomertijd', q);
  },
  async 'cloud'() {
    /* nagebootste server in node; elk toestel is een eigen context. Zoals het echte platform: eigen schrijfactie eerst als hasPendingWrites, daarna bevestigd. */
    const server = () => ({ doc: undefined, sets: 0, luister: new Set(), faal: false, traag: 0 });
    const toestel = async (S, o = {}) => {
      const c = await br.newContext({ timezoneId: 'Europe/Brussels' }); let p; c.on('page', x => p = x); const stuur = (json, m) => p.evaluate(([j, m]) => window._snap?.(j, m), [json, m]).catch(() => { });
      const f = () => p.offline || stuur(S.doc ?? null, {});
      await c.exposeFunction('_set', async j => { S.sets++; if (S.traag) await new Promise(r => setTimeout(r, S.traag)); if (S.faal) { f(); throw Error('unavailable'); } S.doc = j; S.luister.forEach(x => x()); }); await c.exposeFunction('_get', async () => { if (S.faal) throw Error('unavailable'); return S.doc ?? null; }); await c.exposeFunction('_klaar', async () => { S.luister.add(f); f(); });
      p = await open({ dag: '2027-01-05', ctx: c, ls: o.ls, arg: o.soort || 'goed', hash: o.hash, init: soort => {
        const mk = (j, m) => ({ exists: j !== null, data: () => Object.freeze({ json: j }), metadata: { fromCache: false, hasPendingWrites: false, ...m } }); let cb; window._snap = (j, m) => cb?.(mk(j, m));
        const db = { doc: pad => { window._pad = pad; return { get: async () => { if (soort === 'geenget') throw Error('unavailable'); return mk(await window._get(), {}); }, onSnapshot(n) { cb = n; if (soort === 'cache') n(mk(JSON.stringify({ dimmer: { v: 1, t: 5 } }), { fromCache: true })); if (soort === 'legecache') n(mk(null, { fromCache: true })); if (soort !== 'cache' && soort !== 'legecache') window._klaar(); return () => { }; }, set(d) { cb(mk(d.json, { hasPendingWrites: true })); return window._set(d.json); } }; } };
        window.claude = { use: async n => { if (soort === 'null') return null; if (soort === 'gooi') throw Error('x'); if (soort === 'hangt') return new Promise(() => { }); if (soort === 'traag') await new Promise(r => setTimeout(r, 600)); return n === 'db' ? db : { id: async () => { if (soort === 'geenid') return null; if (soort === 'idfout') throw Error('id'); return 'u1'; } }; } };
      } }); p.los = () => { S.luister.delete(f); p.offline = true; }; p.weer = () => { p.offline = false; S.luister.add(f); f(); }; return p;
    };
    const wacht = ms => new Promise(r => setTimeout(r, ms)), inhoud = S => Object.fromEntries(Object.entries(JSON.parse(S.doc)).map(([k, x]) => [k, x.v]));
    for (const soort of ['null', 'gooi', 'hangt', 'geenid', 'idfout', 'cache', 'legecache']) { const S = server(), p = await toestel(S, { soort }); await p.evaluate(() => App.set('x', 1)); await wacht(900); gelijk('cloud ' + soort + ': werkt lokaal, schrijft niets', [await p.evaluate(() => [App.get('x'), App.inCloud()]), S.sets], [[1, false], 0]); await klaar('cloud ' + soort, p); }
    { const S = server(), p = await toestel(S, { soort: 'traag', ls: { dimmer: e(-1) } }); await p.evaluate(() => App.set('x', 1)); await wacht(1800); gelijk('trage cloud: alles van voor de koppeling mee', [inhoud(S), S.sets, await p.evaluate(() => window._pad)], [{ dimmer: -1, x: 1 }, 1, 'data/users/u1/state']); await klaar('traag', p); }
    { const S = server(), p = await toestel(S); await wacht(900); gelijk('leeg toestel schrijft niets', S.sets, 0); await klaar('leeg', p); }
    for (const doc of ['{kapot', 'null', '[]', '5', '{"dimmer":null}']) { const S = server(); S.doc = doc; const p = await toestel(S, { ls: { dimmer: e(1) } }); await wacht(1000); gelijk('kapotte clouddata ' + doc, [inhoud(S), await p.evaluate(() => App.dimmer())], [{ dimmer: 1 }, 1]); await klaar('kapot ' + doc, p); }
    for (const soort of ['goed', 'geenget']) { const S = server(), a = await toestel(S, { soort, ls: { a: e(1) } }), b = await toestel(S, { soort, ls: { b: e(2) } }); await wacht(1700); gelijk('twee toestellen', [inhoud(S), await a.evaluate(() => App.get('b')), await b.evaluate(() => App.get('a'))], [inhoud(S), 2, 1]); waar('cloud heeft beide', 'a' in inhoud(S) && 'b' in inhoud(S));
      /* tegelijk schrijven: laatste overschrijft het hele document, niets mag verdwijnen */
      a.los(); b.los(); S.traag = 100; await Promise.all([a.evaluate(() => App.set('van.a', 1)), b.evaluate(() => App.set('van.b', 1))]); await wacht(1100); S.traag = 0; a.weer(); b.weer(); await wacht(2200); waar('gelijktijdig: cloud heeft beide', 'van.a' in inhoud(S) && 'van.b' in inhoud(S)); gelijk('gelijktijdig: beide toestellen', [await a.evaluate(() => App.get('van.b')), await b.evaluate(() => App.get('van.a'))], [1, 1]);
      /* eigen boodschappen op twee toestellen */
      await Promise.all([naar(a, 'boodschappen'), naar(b, 'boodschappen')]); a.los(); b.los(); for (const [x, t] of [[a, 'koffie'], [b, 'thee']]) { await x.fill('form input', t); await x.press('form input', 'Enter'); } await wacht(1100); a.weer(); b.weer(); await wacht(2200);
      for (const x of [a, b]) { await x.evaluate(() => { document.activeElement.blur(); App.ververs(); }); gelijk('eigen artikels van beide', (await x.locator('[data-extra] .naam').allInnerTexts()).sort(), ['koffie', 'thee']); }
      await a.click('[data-extra] [data-weg] >> nth=0'); await wacht(1200); await b.evaluate(() => App.ververs()); gelijk('verwijderen volgt', await b.locator('[data-extra] .naam').count(), 1);
      /* timers blijven op hun eigen toestel, en geen echo-lus */
      await a.evaluate(() => App.startTimer('Kip', 5)); await wacht(1500); gelijk('timer blijft op eigen toestel', [await a.locator('.timer').count(), await b.locator('.timer').count()], [1, 0]);
      const n = S.sets; await wacht(2500); gelijk('geen echo-lus', S.sets, n); await a.evaluate(() => App.set('dimmer', 1)); await wacht(1500); gelijk('een wijziging = een set', S.sets, n + 1); gelijk('komt aan', await b.evaluate(() => App.dimmer()), 1); waar('ander toestel tekent bij na aantikken vinkje', await b.locator('.melding').count());
      await a.evaluate(() => App.wisAlles()); await wacht(1500); gelijk('wissen volgt', await b.evaluate(() => App.keys('').filter(k => k !== 'timers')), []); gelijk('fouten b', b.fout, []); await b.context().close(); await klaar('twee toestellen', a); }
    { const S = server(); S.faal = true; const p = await toestel(S, { ls: { a: e(1) } }); await wacht(4000); waar('foutende set loopt niet in lus (' + S.sets + ')', S.sets >= 1 && S.sets <= 2); S.faal = false; await p.evaluate(() => App.set('b', 1)); await wacht(1200); gelijk('herstelt na fout', inhoud(S), { a: 1, b: 1 }); await klaar('foutende set', p); }
    { const S = server(); S.faal = true; const p = await toestel(S, { ls: { a: e(1) } }); await wacht(1500); S.faal = false; await wacht(11000); gelijk('probeert vanzelf opnieuw', S.doc && inhoud(S), { a: 1 }); await klaar('opnieuw', p); }
  },
  async 'routes'() {
    const p = await open({ dag: '2027-01-05' }); const goed = { 'vandaag-2027-01-09': '9 januari', week: 'zekeringkast', 'week-draden': 'Drie draden', 'week-smaken': 'andere smaak', koken: 'Recepten', 'koken-zondag': 'Zondag opladen', 'koken-woensdag': 'Woensdag bijladen', 'koken-zondag-2027-01-17': '17 januari', 'koken-afwerking': 'Afwerking', 'recept-oats': 'Overnight oats', 'recept-baked-oats': 'Baked oats', 'recept-kip-oven': 'Kip uit de oven', boodschappen: 'Boodschappen', meterstand: 'Meterstand', instellingen: 'Instellingen' };
    for (const [h, t] of Object.entries(goed)) { const x = await open({ dag: '2027-01-05', hash: h }); waar('diepe link ' + h, (await x.innerText('.scherm')).toLowerCase().includes(t.toLowerCase())); await klaar(h, x); }
    for (const h of ['bestaat-niet', 'constructor', '__proto__', 'toString', 'constructor-x', '%', '%E0%A4%A', 'vandaag-2027-13-45', 'vandaag-2027-02-30', 'vandaag-9999-12-31', 'vandaag-0001-01-01', 'vandaag-', 'koken-zondag-2027-01-05', 'koken-zondag-9999-99-99', 'koken-x', 'recept', 'recept-constructor', 'recept-', 'week-x', 'meterstand-x', '-', '--', '<img src=x onerror=xss=1>', 'vandaag-<img src=x onerror=xss=1>', 'recept-%22%3E%3Cimg%20src=x%20onerror=xss=1%3E']) { await naar(p, h); const t = await p.innerText('.scherm'); waar('foute hash ' + h, t.length > 40 && !/Kortsluiting|NaN|undefined/.test(t)); }
    gelijk('geen xss via hash', await p.evaluate(() => window.xss), 0); await klaar('routes', p);
  },
  async 'xss'() {
    const X = '"><img src=x onerror="xss=1">\'<b class=ingespoten>', p = await open({ dag: '2027-03-01', hash: 'boodschappen' });
    await p.fill('form input', X.slice(0, 60)); await p.press('form input', 'Enter'); await p.evaluate(X => { const data = {}, z = (k, v) => data[k] = { v, t: 1 };
      z('dimmer', X); z('stabiel', X); z('ontbijt.standaard', X); z('ontbijt.2027-03-01', X); z('smaak.2027-03-01', [X]); z('porties', X); z('lijst.personen', X); z('timers', [{ id: X, naam: X, naar: X, eind: 9e15, min: X }]); z('lijst.extra.2027-03-01', [{ id: X, t: X }]); z('lijst.extra.2027-03-01.' + X, { t: X }); z('gewicht.2027-02-20-' + X, 80); z('gewicht.2027-02-21', X); z('meter.2027-02-04.kg', X); z('gewogen.2027-03-07.kip', X); z('gewogen.2027-03-03.rijst', X); z('tarra.kip', X); z('stap.2027-03-07.0', X); z(X, X);
      App.importeer(JSON.stringify({ app: 'schakelschema', data })); }, X);
    for (const h of ['vandaag', 'week', 'week-smaken', 'koken', 'koken-zondag', 'koken-woensdag', 'recept-weekendlunch', 'boodschappen', 'meterstand', 'instellingen']) { await naar(p, h); gelijk('xss ' + h, await p.evaluate(() => [window.xss, document.querySelectorAll('.ingespoten,[onerror]').length, /Kortsluiting/.test(document.body.innerText)]), [0, 0, false]); }
    gelijk('xss na laden', await p.evaluate(() => window.xss), 0); await klaar('xss', p);
  }
};
(async () => {
  br = await pw.chromium.launch();
  for (const [n, f] of Object.entries(T)) { if (process.env.ALLEEN && !n.includes(process.env.ALLEEN)) continue; const a = ok, b = fouten.length; try { await f(); } catch (x) { fouten.push(n + ' afgebroken'); console.log('FOUT  ' + n + ' afgebroken: ' + x.message.split('\n').slice(0, 4).join(' | ')); } console.log(`${n}: ${ok - a} goed, ${fouten.length - b} fout`); }
  await br.close(); console.log(`\nTotaal: ${ok} goed, ${fouten.length} fout`); process.exit(fouten.length ? 1 : 0);
})();
