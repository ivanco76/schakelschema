/* Kern: opslag, datums, planlogica, timers, router, UI-helpers. Geen bibliotheken. */
const App = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- opslag: { sleutel: {v, t} }, per sleutel wint de nieuwste ---------- */
  const LS = 'schakelschema.v1';
  let mem = {}, cloud = null, cloudTimer, wolk = {}, mislukt = 0, opslagOk = true, gewaarschuwd = false;
  const geldig = o => o && typeof o === 'object' && !Array.isArray(o);
  const echteDatum = s => { if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false; const [y, m, d] = s.split('-').map(Number), x = new Date(y, m - 1, d, 12); return x.getMonth() === m - 1 && x.getDate() === d; };
  /* past deze waarde bij deze sleutel? Houdt een kapotte of vreemde kopie buiten, zodat geen scherm erop vastloopt */
  const past = (k, v) => {
    if (k === '__proto__') return false; if (v === null) return true; const [a, b, c] = k.split('.'), getal = Number.isFinite(v);
    if (k === 'dimmer') return v === -1 || v === 0 || v === 1;
    if (k === 'stabiel') return echteDatum(v);
    if (k === 'timers') return Array.isArray(v) && v.every(t => geldig(t) && Number.isFinite(t.eind));
    if (a === 'ontbijt') return ['oats', 'smoothie', 'baked-oats'].includes(v);
    if (a === 'smaak') return Array.isArray(v) && v.every(x => Object.hasOwn(DATA.smaken, x));
    if (a === 'gewicht') return echteDatum(k.slice(8)) && getal;
    if (a === 'meter') return echteDatum(b) && getal;
    if (a === 'gewogen' || a === 'tarra') return getal && v >= 0;
    if (a === 'lijst' && b === 'extra' && k.split('.').length > 3) return geldig(v);
    return true;
  };
  const goed = (k, x) => geldig(x) && 'v' in x && Number.isFinite(x.t) && past(k, x.v);
  const laad = () => { try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); return geldig(o) ? Object.fromEntries(Object.entries(o).filter(([k, x]) => goed(k, x))) : {}; } catch { return {}; } };
  /* eerst bijlezen wat een ander tabblad intussen bewaarde */
  const bewaar = () => { voegSamen(laad()); try { localStorage.setItem(LS, JSON.stringify(mem)); opslagOk = true; } catch { opslagOk = false; } };
  const voegSamen = o => { let n = 0; if (!geldig(o)) return 0; for (const k of Object.keys(o)) { const x = o[k]; if (goed(k, x) && (!Object.hasOwn(mem, k) || mem[k].t < x.t)) { mem[k] = { v: x.v, t: x.t }; n++; } } return n; };
  mem = laad(); try { localStorage.setItem(LS + '.proef', '1'); localStorage.removeItem(LS + '.proef'); } catch { opslagOk = false; }
  /* altijd later dan wat er al staat, ook als een klok ooit voorliep */
  const tijdNa = k => Math.max(Date.now(), (Object.hasOwn(mem, k) ? mem[k].t : 0) + 1);
  const get = (k, d = null) => Object.hasOwn(mem, k) && mem[k].v !== null ? mem[k].v : d;
  const set = (k, v) => { voegSamen(laad()); mem[k] = { v, t: tijdNa(k) }; bewaar(); if (!opslagOk && !cloud && !gewaarschuwd) { gewaarschuwd = true; setTimeout(() => cloud || toast('Bewaren lukt hier niet. Kijk bij Instellingen.'), 2800); } planCloud(); };
  const keys = p => Object.keys(mem).filter(k => k.startsWith(p) && mem[k].v !== null);
  const exporteer = () => JSON.stringify({ app: 'schakelschema', versie: 1, data: mem }, null, 1);
  /* wint = true: de kopie vervangt ook wat nieuwer is */
  const importeer = (tekst, wint) => { const o = JSON.parse(tekst); if (o?.app !== 'schakelschema' || !geldig(o.data)) throw Error('Dit is geen Schakelschema-reservekopie.'); voegSamen(laad()); if (wint) for (const k of Object.keys(o.data)) if (geldig(o.data[k])) o.data[k].t = tijdNa(k); const n = voegSamen(o.data); bewaar(); tekenTimers(); cloudOp(); return n; };
  const wisAlles = () => { voegSamen(laad()); for (const k of Object.keys(mem)) mem[k] = { v: null, t: tijdNa(k) }; bewaar(); tekenTimers(); cloudOp(); };
  let bezig = false, nogEens = false;
  /* Staat hier iets nieuwers dan in de cloud? Enkel dan schrijven, anders houden twee toestellen elkaar bezig. Timers blijven op hun eigen toestel. */
  const achter = () => Object.keys(mem).some(k => k !== 'timers' && !(geldig(wolk[k]) && wolk[k].t >= mem[k].t));
  const planCloud = (ms = 700) => { if (!cloud) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudOp, ms); };
  async function cloudOp() {
    if (!cloud) return; if (bezig) { nogEens = true; return; } if (!achter()) return; bezig = true; let ok = false;
    try { /* eerst samenvoegen: set vervangt alles, ook wat een ander toestel net bewaarde */
      const s = await cloud.get(), o = s.exists ? JSON.parse(s.data().json) : {}; if (geldig(o)) { delete o.timers; if (!s.metadata?.fromCache) wolk = o; if (voegSamen(o)) { bewaar(); if (!typt()) teken(true); } }
    } catch { }
    try { const { timers: _, ...rest } = mem; if (achter()) await cloud.set({ json: JSON.stringify(rest) }); ok = true; } catch { }
    bezig = false; const weer = nogEens; nogEens = false;
    if (ok) { mislukt = 0; if (weer) cloudOp(); } else if (mislukt++ < 5) planCloud(4000 * 2 ** mislukt);
  }
  /* In een claude.ai-artifact: privé bewaren op de account van de gebruiker, zodat gegevens niet aan één browser hangen */
  async function koppelCloud() {
    try {
      if (!window.claude?.use) return;
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const doc = db.doc('data/users/' + id + '/state');
      doc.onSnapshot(s => { if (s.metadata?.fromCache && !s.exists) return; let o = {}; try { o = s.exists ? JSON.parse(s.data().json) : {}; } catch { } if (!geldig(o)) o = {}; delete o.timers; const n = voegSamen(o);
        /* set vervangt het hele document: enkel vergelijken met wat de server bevestigt, en aanvullen wat een ander toestel overschreef */
        if (!s.metadata?.fromCache && !s.metadata?.hasPendingWrites) { wolk = o; cloud = doc; if (!mislukt && achter()) planCloud(); }
        if (n) { bewaar(); if (!typt()) teken(true); }
      }, () => { });
    } catch { }
  }

  /* ---------- datums: altijd lokale 'YYYY-MM-DD' ---------- */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dat = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const plus = (s, n) => { const d = dat(s); d.setDate(d.getDate() + n); return iso(d); };
  const verschil = (a, b) => Math.round((dat(b) - dat(a)) / 864e5);
  const testdag = (() => { try { return new URLSearchParams(location.search).get('dag'); } catch { return null; } })();
  const vandaag = () => /^\d{4}-\d\d-\d\d$/.test(testdag || '') ? testdag : iso(new Date());
  const dow = s => dat(s).getDay(), maandagVan = s => plus(s, -((dow(s) + 6) % 7));
  const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const datumTekst = (s, kort) => { const d = dat(s); return (kort ? DATA.dagen[d.getDay()].k.toLowerCase() : DATA.dagen[d.getDay()].naam) + ' ' + d.getDate() + ' ' + (kort ? MND[d.getMonth()].slice(0, 3) : MND[d.getMonth()]); };

  /* ---------- getallen (nl-BE) ---------- */
  const nr = (n, dec = 0) => { const t = Math.abs(n).toFixed(dec), [a, b] = t.split('.'); return (n < 0 && +t ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, '.') + (b ? ',' + b : ''); };
  const lees = s => { const v = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'); if (!/^\d*\.?\d+$|^\d+\.$/.test(v)) return null; const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const kaal = (n, dec = 2) => nr(n, dec).replace(/,?0+$/, m => m.startsWith(',') ? '' : (nr(n, dec).includes(',') ? '' : m));
  const hoev = (q, u) => { if (q == null) return ''; if (u === 'g' && q >= 1000) return kaal(q / 1000) + ' kg'; if (u === 'ml' && q >= 1000) return kaal(q / 1000) + ' l'; if (u === 'st') return kaal(q); if (u === 'tl') { const h = Math.floor(q), r = q - h; return (r === .5 ? (h || '') + '½' : kaal(q)) + ' tl'; } return kaal(q, q < 10 ? 1 : 0) + ' ' + u; };

  /* ---------- planlogica ---------- */
  const dimmer = () => get('dimmer', 0); /* -1 minder op rustdagen, 0 zoals het boekje, 1 extra op trainingsdagen */
  const isRust = d => DATA.dagen[d].type === 'rust';
  const dRijst = d => dimmer() === -1 && isRust(d) ? -55 : dimmer() === 1 && !isRust(d) ? 55 : 0;
  const dAard = d => d === 6 ? 0 : dimmer() === -1 && isRust(d) ? -100 : dimmer() === 1 && !isRust(d) ? 100 : 0;
  const rijstBereid = d => (isRust(d) ? 110 : 200) + dRijst(d);
  const aardBereid = d => d === 6 ? 0 : ({ 0: 225, 2: 345, 4: 345 }[d] || 195) + dAard(d);
  const fase = s => s < DATA.start ? 'voor' : s <= DATA.stop ? 'plan' : s <= DATA.eind ? 'na' : 'klaar';
  /* extra kcal per dag na 4 februari: +150 per week tot 'stabiel' (datum). Keuze van de app: niet vooruitlopen op vandaag en nooit boven +600 zonder dat de gebruiker zelf beslist. */
  const EXTRA_MAX = 600;
  const extraKcal = s => { if (fase(s) !== 'na') return 0; const st = get('stabiel'), eerst = '2027-02-05'; let d = s; if (vandaag() < d) d = vandaag() < eerst ? eerst : vandaag(); if (st && st < d) d = st < eerst ? eerst : st; return Math.min(EXTRA_MAX, 150 * (Math.floor(verschil(eerst, d) / 7) + 1)); };
  /* smaak van de week waarin datum s valt; [] = nog te kiezen */
  const smaak = s => { const m = maandagVan(s), eigen = get('smaak.' + m); if (Array.isArray(eigen) && eigen.length) return eigen.filter(k => DATA.smaken[k]); const k = Object.keys(DATA.smaken).find(k => DATA.smaken[k].week === m); return k ? [k] : []; };
  const smaakNaam = a => a.length ? a.map(k => DATA.smaken[k].naam).join(' + ') : 'kies je smaak';
  const ontbijt = s => { const o = get('ontbijt.' + s); return DATA.recepten[o] ? o : get('ontbijt.standaard', 'oats'); };
  /* alle momenten van een dag, in volgorde. soort: eten | training | water */
  function dag(s) {
    const d = dow(s), D = DATA.dagen[d], z = d === 0, tr = D.type === 'training', sm = smaakNaam(smaak(s)), m = [];
    const o = ontbijt(s), aard = aardBereid(d);
    if (z) m.push({ id: 'water', tijd: 'Vooraf', soort: 'water', titel: '300–500 ml water', detail: 'Banaan in je tas' }, { id: 'training', tijd: '9u', uur: 9, soort: 'training', titel: 'Training', detail: 'Nuchter' }, { id: 'ontbijt', tijd: 'Nadien', uur: 11, soort: 'eten', titel: 'Pannenkoeken', detail: 'Binnen 2 uur', recept: 'pannenkoeken', art: 'pannenkoeken' });
    else m.push({ id: 'ontbijt', tijd: 'Ochtend', uur: 7, soort: 'eten', titel: DATA.recepten[o].titel, detail: DATA.recepten[o].kcal + ' kcal, ' + DATA.recepten[o].ei + ' eiwit', recept: o, art: DATA.recepten[o].art, keuze: ['oats', 'smoothie', 'baked-oats'] });
    m.push({ id: 'lunch', tijd: 'Middag', uur: 12, soort: 'eten', titel: 'Kip, rijst en groenten', smaak: sm, porties: [['ei', 130, 'kip'], ['kh', rijstBereid(d), 'rijst'], ['gr', 200, 'groenten']], recept: z || d === 6 ? 'weekendlunch' : null, art: smaak(s)[0] ? DATA.smaken[smaak(s)[0]].art : 'weekendlunch' });
    const snack = { id: 'snack', tijd: tr ? '22u30' : '16u', uur: tr ? 22.5 : 16, soort: 'eten', titel: 'Snack: platte kaas', porties: [['ei', 300, 'magere platte kaas'], ['gr', isRust(d) ? 100 : null, isRust(d) ? 'fruit' : '1 banaan']] };
    if (!tr) m.push(snack);
    const A = { 1: ['130', 'gehakt'], 2: ['130', 'kip'], 3: ['175', 'pollak'], 4: ['130', 'kip'], 5: [null, 'omelet van 3 eieren'], 6: null, 0: ['130', 'kip'] }[d];
    const av = { id: 'avond', tijd: tr ? '18u' : 'Avond', uur: 18, soort: 'eten', titel: D.avond, detail: D.groenten, art: { 0: 'kip-oven', 1: 'doos-ma-avond', 2: 'doos-di-avond', 3: 'doos-wo-avond', 4: 'doos-do-avond', 5: 'doos-vr-avond', 6: 'pasta' }[d], recept: d === 6 ? 'pasta' : z ? 'kip-oven' : null, kruiden: DATA.afwerking[d]?.[1] };
    av.porties = d === 6 ? [['ei', 400, 'saus'], ['kh', 200, 'pasta'], ['ei', 15, 'parmezaan']] : [['ei', A[0] && +A[0], A[1]], ['kh', aard, 'aardappelen'], ['gr', 240, 'groenten']];
    if (d === 5) av.porties.splice(1, 0, ['ei', 150, 'platte kaas, koud erbij']);
    av.hoe = d === 3 ? DATA.pollakVers : d === 5 ? DATA.vrijdagVers : null;
    m.push(av);
    if (tr) m.push({ id: 'training', tijd: '21u', uur: 21, soort: 'training', titel: 'Training' }, snack);
    return { datum: s, dow: d, ...D, momenten: m, kcalExtra: extraKcal(s), aangepast: !!(dRijst(d) || dAard(d)), fase: fase(s) };
  }
  /* taken naast het eten. id is de afvinksleutel */
  function taken(s) {
    const d = dow(s), t = [], f = fase(s);
    if (s < plus(DATA.start, -2)) return t;
    const moment = DATA.meter.momenten.find(m => m[0] === s);
    if (s >= DATA.start && f !== 'klaar') t.push({ id: 'wegen', titel: 'Weeg je nuchter', detail: moment ? (moment[1] ? 'Vandaag ook buikomtrek en vetpercentage' : 'Vandaag ook je buikomtrek') : '', naar: 'meterstand' });
    if (d === 3 && f !== 'voor') t.push({ id: 'pollak', titel: 'Leg de pollak in de koelkast', detail: 'Laat hem vanaf de ochtend ontdooien', naar: 'koken-woensdag' });
    if (d === 3 && f !== 'voor') t.push({ id: 'prep-wo', titel: 'Woensdag bijladen', detail: 'Voor donderdag en vrijdag', naar: 'koken-woensdag' });
    if (d === 2 && f !== 'voor') t.push({ id: 'ontdooi', titel: 'Leg de lunch van morgen in de koelkast', detail: 'Uit de diepvries, vanavond', naar: null });
    if (d === 6) t.push({ id: 'lijst', titel: 'Boodschappen voor de nieuwe week', detail: 'Morgen kook je vooruit', naar: 'boodschappen' });
    if (d === 0) t.push({ id: 'prep-zo', titel: 'Zondag opladen', detail: 'Smaak van maandag: ' + smaakNaam(smaak(plus(s, 1))), naar: 'koken-zondag' });
    return t;
  }
  const klaarKey = (s, id) => 'ok.' + s + '.' + id;
  const isKlaar = (s, id) => !!get(klaarKey(s, id)); const zetKlaar = (s, id, v) => set(klaarKey(s, id), !!v);

  /* Vooruit koken: hoeveelheden, eigen gewicht -> grammen per doosje. datum = dag waarop je kookt */
  const prepDatum = (w, s = vandaag()) => { const doel = w === 'zo' ? 0 : 3; return plus(s, (doel - dow(s) + 7) % 7); };
  function prep(w, datum = prepDatum(w)) {
    const P = DATA.prep[w], DAG = { ma: 1, di: 2, wo: 3, do: 4, vr: 5 }, sneller = w === 'zo' && !!get('sneller.' + datum);
    const prod = P.producten.map(p => {
      let delen = p.delen || p.boxen.map(() => 1), rauw = p.rauw, bereid = p.bereid, vooraf = 0;
      if (p.delen) {
        delen = p.delen.map((x, i) => { const d = DAG[p.boxen[i].slice(0, 2)], k = p.id === 'rijst' ? dRijst(d) : dAard(d); return x + (k ? Math.sign(k) * (p.id === 'rijst' ? 20 : 100) : 0); });
        rauw = delen.reduce((a, b) => a + b, 0); bereid = Math.round(rauw * (p.id === 'rijst' ? 2.8 : .98) / 5) * 5;
      }
      if (sneller && p.id === 'kip') { rauw += 180; vooraf = 130; bereid += 130; }
      if (sneller && p.id === 'rijst') { const x = dRijst(0) ? 90 : 70; rauw += x; vooraf = rijstBereid(0); bereid += vooraf; }
      const eigen = get('gewogen.' + datum + '.' + p.id), som = delen.reduce((a, b) => a + b, 0);
      /* de som van de doosjes is altijd het gewogen totaal: bij gelijke porties krijgen de eerste doosjes de overschietende gram */
      const verdeel = g => { const n = Math.round(Math.max(0, g - vooraf)), k = p.boxen.length, uit = {}; let over = n; p.boxen.forEach((b, i) => { if (b !== p.rest) { uit[b] = p.delen ? Math.round(n * Math.round(100 * delen[i] / som) / 100) : Math.floor(n / k) + (i < n % k ? 1 : 0); over -= uit[b]; } }); if (p.rest) uit[p.rest] = over; return uit; };
      return { ...p, rauw, bereid, vooraf, eigen, pct: p.delen ? p.boxen.map((b, i) => b === p.rest ? 'rest' : Math.round(100 * delen[i] / som)) : null, perBox: eigen ? verdeel(eigen) : null };
    });
    const bij = (id, b) => prod.find(p => p.id === id)?.perBox?.[b] ?? null;
    const boxen = P.boxen.map(b => { const d = DAG[b.id.slice(0, 2)], lunch = b.id.endsWith('l'); return { ...b, ei: { naam: b.ei[0], doel: b.ei[1], g: bij(b.ei[0], b.id) }, kh: { naam: b.kh[0], doel: b.kh[0] === 'rijst' ? rijstBereid(d) : aardBereid(d), g: bij(b.kh[0], b.id) }, gr: { naam: 'groenten', doel: b.gr, g: bij(lunch ? 'groenlunch' : 'groenavond', b.id) } }; });
    return { ...P, w, datum, sneller, producten: prod, boxen, smaak: smaak(plus(datum, w === 'zo' ? 1 : 0)), aangepast: dimmer() !== 0 };
  }
  /* boodschappen: [{id,naam,q,u,groep}] ; personen en ontbijt optioneel */
  function boodschappen({ personen = 1, ontbijt: metOntbijt = false, maandag } = {}) {
    const l = DATA.boodschappen.map(([id, naam, q, u, groep]) => ({ id, naam, q, u, groep, app: false }));
    const x = id => l.find(i => i.id === id), k = dimmer();
    if (k) { x('rijst').q += k === -1 ? -80 : 60; x('aardappelen').q += k * 300; }
    if (metOntbijt) {
      const m = maandag || maandagVan(vandaag()), som = {};
      for (let i = 0; i < 7; i++) { const r = DATA.recepten[i === 6 ? 'pannenkoeken' : ontbijt(plus(m, i))]; for (const [n, q, u, , o] of r.ing) if (!o?.som) { const id = { 'Halfvolle melk': 'melk', 'Magere platte kaas': 'kaas', 'Magere platte kaas erbovenop': 'kaas', 'Whey': 'whey', 'Havermout': 'havermout', 'Fruit': 'ontbijtfruit', 'Fruit erbovenop': 'ontbijtfruit', 'Pindakaas': 'pindakaas', 'Chiazaad': 'chia', 'Ei': 'eieren', 'Eieren': 'eieren', 'Bakpoeder': 'bakpoeder', 'Olijfolie om te bakken': 'olie' }[n]; som[id] = som[id] || { q: 0, u }; som[id].q += q; } }
      const N = { melk: ['Halfvolle melk', 'Zuivel en eieren'], whey: ['Whey', 'Voorraadkast'], havermout: ['Havermout', 'Voorraadkast'], ontbijtfruit: ['Fruit voor het ontbijt', 'Groenten en fruit'], pindakaas: ['Pindakaas', 'Voorraadkast'], chia: ['Chiazaad', 'Voorraadkast'], bakpoeder: ['Bakpoeder', 'Voorraadkast'] };
      for (const id in som) x(id) ? x(id).q += som[id].q : l.push({ id, naam: N[id][0], groep: N[id][1], ...som[id], app: true });
    }
    l.forEach(i => i.q *= personen); return l;
  }
  /* meterstand */
  const wegingen = () => keys('gewicht.').map(k => [k.slice(8), get(k)]).filter(x => Number.isFinite(x[1])).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const gemiddelde = s => { const w = wegingen(), r = s === DATA.start ? w.filter(x => x[0] === s) : w.filter(x => x[0] >= plus(s, -7) && x[0] < s); return r.length ? { kg: r.reduce((a, x) => a + x[1], 0) / r.length, n: r.length } : null; };
  const meting = s => { const hand = get('meter.' + s + '.kg'), g = gemiddelde(s); return { kg: hand ?? g?.kg ?? null, auto: hand == null && !!g, n: g?.n || 0, cm: get('meter.' + s + '.cm'), vet: get('meter.' + s + '.vet') }; };

  /* ---------- timers: overleven navigatie en herladen ---------- */
  let audio, wl;
  const timers = () => get('timers', []);
  const zetTimers = l => { set('timers', l); tekenTimers(); };
  const ontgrendel = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => { }); } catch { } };
  const piep = () => { try { for (let i = 0; i < 6; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .35; o.frequency.value = i % 2 ? 660 : 880; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .3); } } catch { } try { navigator.vibrate?.([300, 150, 300, 150, 600]); } catch { } };
  let wlBezig = false, wlGeweigerd = 0;
  async function wakker(aan) { if (wlBezig || (aan && (wl || document.hidden || Date.now() < wlGeweigerd)) || (!aan && !wl)) return; wlBezig = true; try { if (aan) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } else { await wl.release(); wl = null; } } catch { wl = null; wlGeweigerd = Date.now() + 15000; } wlBezig = false; }
  const startTimer = (naam, min, naar) => { ontgrendel(); zetTimers([...timers(), { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), naam, eind: Date.now() + min * 6e4, min, naar: naar || location.hash.slice(1), af: false }]); toast(naam + ': ' + min + ' min gestart'); };
  const kloktekst = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  function tekenTimers() {
    const b = $('#timers'), l = timers(); b.hidden = !l.length; document.body.classList.toggle('met-timers', !!l.length);
    b.innerHTML = l.map(t => `<div class="timer${t.eind <= Date.now() ? ' af' : ''}" data-t="${esc(t.id)}"><a href="#${esc(t.naar)}"><span>${esc(t.naam)}</span><b class="klok" role="timer"></b></a><button data-plus="${esc(t.id)}" aria-label="1 minuut extra voor ${esc(t.naam)}">+1</button><button data-weg="${esc(t.id)}" aria-label="Stop timer ${esc(t.naam)}">${icoon('kruis')}</button></div>`).join(''); document.body.style.setProperty('--onder', b.offsetHeight + 'px'); tik();
  }
  function tik() { const l = timers(); let nieuw = false; for (const t of l) { const r = t.eind - Date.now(), e = $(`[data-t="${CSS.escape(t.id)}"]`); if (e) { $('.klok', e).textContent = r > 0 ? kloktekst(r) : 'Klaar'; e.classList.toggle('af', r <= 0); } if (r <= 0 && !t.af) { t.af = true; nieuw = true; } } if (nieuw) { piep(); set('timers', l); toast('Timer klaar: ' + l.filter(t => t.eind <= Date.now()).map(t => t.naam).join(', ')); } wakker(!!l.some(t => !t.af) || document.body.dataset.wakker === '1'); }

  /* ---------- UI ---------- */
  const PAD = {
    huis: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"/><path d="M9 13v.01M15 13v.01M12 8.5v.01" stroke-width="3"/>', week: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 8v5M15 11v5" stroke-width="4"/>', koken: '<path d="M4 10h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-5ZM17 11h4M8 3v3M12.5 3v3"/>',
    lijst: '<path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L7.500 4.500M3.500 12l1.500 1.500 2.500-3M3.500 18l1.500 1.500 2.500-3"/>', meter: '<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5"/>', tandwiel: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    vink: '<path d="m5 12.500 4.500 4.500L19 7"/>', kruis: '<path d="M6 6l12 12M18 6 6 18"/>', links: '<path d="m15 5-7 7 7 7"/>', rechts: '<path d="m9 5 7 7-7 7"/>', klok: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2h6"/>', halter: '<path d="M8 12h8M6 7v10M3 9.500v5M18 7v10M21 9.500v5"/>', water: '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3Z"/>', plus: '<path d="M12 5v14M5 12h14"/>', min: '<path d="M5 12h14"/>', deel: '<path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v8h14v-8"/>', sneeuw: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.500v.01"/>', kopie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', prullen: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'
  };
  const icoon = (n, k = '') => `<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true">${PAD[n] || ''}</svg>`;
  const art = (n, alt = '', k = '') => ART[n] ? `<img class="art ${k}" src="${ART[n]}" alt="${esc(alt)}" decoding="async">` : `<span class="art leeg ${k}" aria-hidden="true"></span>`;
  /* drie draden die in een illustratie lopen, zoals bovenaan elk recept */
  const draden = (kh, ei, gr, artNaam, vlak = 'geel') => `<div class="draden vlak-${vlak}"><svg viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true"><path class="d-bruin" d="M0 62H150C200 62 210 88 270 88H320"/><path class="d-blauw" d="M0 122H320"/><path class="d-geel" d="M0 182H150C200 182 210 156 270 156H320"/><path class="d-groen" d="M0 182H150C200 182 210 156 270 156H320"/></svg><ul><li><b>${esc(kh)}</b> koolhydraten</li><li><b>${esc(ei)}</b> eiwit</li><li><b>${esc(gr[0])}</b> ${esc(gr[1])}</li></ul>${art(artNaam)}</div>`;
  const schakelaar = (aan, naam = '') => `<span class="schakelaar${aan ? ' aan' : ''}"${naam ? ` role="img" aria-label="${esc(naam)}"` : ' aria-hidden="true"'}><i></i></span>`;
  let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('zicht'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('zicht'), 2600); };
  /* onderblad: blad(titel, html, (el, sluit) => {...}) */
  function blad(titel, html, klaar) { const d = document.createElement('dialog'); d.className = 'blad'; d.setAttribute('aria-label', titel); d.innerHTML = `<header><h2>${esc(titel)}</h2><button class="rond" data-sluit aria-label="Sluiten">${icoon('kruis')}</button></header><div class="blad-in">${html}</div>`; document.body.append(d); const sluit = () => d.close(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-sluit]')) sluit(); }); d.showModal(); klaar?.(d, sluit); return sluit; }
  const kopieer = async t => { try { await navigator.clipboard.writeText(t); toast('Gekopieerd'); return true; } catch { blad('Kopieer deze tekst', `<textarea class="kopie" readonly rows="10">${esc(t)}</textarea>`, d => $('textarea', d).select()); return false; } };

  /* ---------- router: App.scherm(naam, {tab, titel, maak(root, param)}) ; #naam of #naam-param ---------- */
  const schermen = Object.create(null); const scherm = (n, o) => schermen[n] = o; let huidig = '';
  const TABS = [['vandaag', 'huis', 'Vandaag'], ['week', 'week', 'Week'], ['koken', 'koken', 'Koken'], ['boodschappen', 'lijst', 'Lijst'], ['meterstand', 'meter', 'Meter']];
  const zoek = h => { if (schermen[h]) return [schermen[h], null, h]; const i = h.indexOf('-'); const n = h.slice(0, i); return i > 0 && schermen[n] ? [schermen[n], h.slice(i + 1), n] : [schermen.vandaag, null, 'vandaag']; };
  function teken(zelfde) {
    let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch { } const [s, p, n] = zoek(h || 'vandaag'), r = $('#scherm'), y = scrollY; document.body.dataset.wakker = '';
    r.replaceChildren(); const el = document.createElement('div'); el.className = 'scherm s-' + n; r.append(el);
    try { s.maak(el, p); } catch (e) { console.error(e); el.innerHTML = '<div class="blok"><h1>Kortsluiting</h1><p>Dit scherm kon niet geladen worden. Ga terug naar vandaag.</p><a class="knop" href="#vandaag">Naar vandaag</a></div>'; }
    $('#tabs').innerHTML = TABS.map(([id, ic, t]) => `<a href="#${id}"${s.tab === id ? ' aria-current="page"' : ''}>${icoon(ic)}<span>${t}</span></a>`).join('');
    document.title = (s.titel ? (typeof s.titel === 'function' ? s.titel(p) : s.titel) + ' · ' : '') + 'Schakelschema'; scrollTo(0, zelfde === true ? y : 0); if (zelfde !== true && huidig) r.focus({ preventScroll: true }); huidig = h; tik();
  }
  const ververs = () => teken(true), ga = h => { location.hash = h; };
  /* een vinkje houdt ook de focus vast, maar daar typ je niet in */
  const typt = () => !!document.activeElement?.matches?.('input:not([type=checkbox],[type=radio]),textarea');
  function start() {
    addEventListener('hashchange', () => { $$('dialog[open]').forEach(d => d.close()); teken(); }); let dagNu = vandaag();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cloudOp(); return; } tik(); if (vandaag() !== dagNu) { dagNu = vandaag(); teken(); } });
    addEventListener('storage', e => { if (e.key === LS && voegSamen(laad()) && !typt()) { tekenTimers(); teken(true); } });
    $('#timers').addEventListener('click', e => { const w = e.target.closest('[data-weg]'), q = e.target.closest('[data-plus]'); ontgrendel(); if (w) zetTimers(timers().filter(t => t.id !== w.dataset.weg)); if (q) zetTimers(timers().map(t => t.id === q.dataset.plus ? { ...t, eind: Math.max(Date.now(), t.eind) + 6e4, af: false } : t)); });
    /* na herladen of een oproep staat het geluid stil tot de volgende aanraking */
    document.addEventListener('click', e => { if (audio?.state !== 'running' && timers().some(t => !t.af)) ontgrendel(); const t = e.target.closest('[data-timer]'); if (t) { const [n, m, naar] = t.dataset.timer.split('|'); startTimer(n, +m, naar); } });
    setInterval(() => { tik(); /* middernacht met de app open */ if (vandaag() !== dagNu && !document.hidden && !typt() && !$('dialog[open]')) { dagNu = vandaag(); teken(true); } }, 1000); teken(); tekenTimers(); koppelCloud();
    try { navigator.storage?.persist?.()?.catch(() => { }); } catch { }
    if ('serviceWorker' in navigator && isSecureContext && $('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  return { $, $$, esc, get, set, keys, exporteer, importeer, wisAlles, inCloud: () => !!cloud, opslagOk: () => opslagOk, iso, dat, plus, verschil, vandaag, dow, maandagVan, datumTekst, nr, lees, kaal, hoev, dimmer, fase, extraKcal, EXTRA_MAX, smaak, smaakNaam, ontbijt, dag, taken, isKlaar, zetKlaar, prepDatum, prep, boodschappen, wegingen, gemiddelde, meting, rijstBereid, aardBereid, timers, startTimer, wakker: v => { document.body.dataset.wakker = v ? '1' : ''; wakker(v); }, icoon, art, draden, schakelaar, toast, blad, kopieer, scherm, ververs, ga, start };
})();
