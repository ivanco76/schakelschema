/* Recept: #recept-<id>. Alles in kaart per portie; de portieteller rekent om. */
const { $, $$, esc } = App;
const IDS = Object.keys(DATA.recepten);
const OVEN = [[10, 'Groenten in de oven'], [15, 'Kip in de oven'], [40, 'Kip uit de oven: klaar']];

/* Terug naar het scherm waar je vandaan kwam, niet naar het vorige recept */
let vanwaar = 'koken';
addEventListener('hashchange', e => { const h = new URL(e.oldURL).hash.slice(1) || 'vandaag'; if (!h.startsWith('recept-') && h !== 'instellingen') vanwaar = /^[\w-]+$/.test(h) ? h : 'koken'; });
const TERUG = { vandaag: 'Vandaag', week: 'Week', koken: 'Koken', boodschappen: 'Lijst', meterstand: 'Meter', instellingen: 'Instellingen' };
const terugknop = () => `<a class="terugknop" href="#${vanwaar}">${App.icoon('links')}<span>${TERUG[vanwaar.split('-')[0]] || 'Terug'}</span></a>`;

let schermAan = null; /* id van het recept waarvoor het scherm aan blijft */
let dagKeuze = null; /* { datum, v }: gekozen dag bij de weekendlunch, enkel vandaag geldig */
const teller = n => n + (n === 1 ? ' portie' : ' porties');
const klok = ms => { const d = new Date(ms); return d.getHours() + 'u' + String(d.getMinutes()).padStart(2, '0'); };

function onbekend(root) {
  root.innerHTML = `<header class="kop"><h1>Geen aansluiting</h1><p>Dit recept staat niet in je schema. Kies er hieronder een.</p></header>
    <ul class="blok lijst">${IDS.map(i => `<li><a href="#recept-${i}"><span>${esc(DATA.recepten[i].titel)}</span>${App.icoon('rechts')}</a></li>`).join('')}</ul>`;
}

function maak(root, id) {
  if (!Object.hasOwn(DATA.recepten, id || '')) return onbekend(root);
  const R = DATA.recepten[id], nu = App.vandaag();
  let n = Math.min(8, Math.max(1, Math.round(+App.get('porties', 1)) || 1));
  let v = R.varianten ? (dagKeuze?.datum === nu ? dagKeuze.v : App.dow(nu) === 0 ? 'zo' : 'za') : null;
  const klaarSleutel = 'stap.' + nu + '.recept-' + id, af = new Set([].concat(App.get(klaarSleutel, [])));

  /* Dimmer: enkel rijst in de weekendlunch en aardappelen uit de oven veranderen mee */
  const dimmer = () => {
    if (v) { const d = v === 'zo' ? 0 : 6, ber = App.rijstBereid(d), dif = ber - R.varianten[v].bereid; return { i: R.ing.findIndex(x => x[4]?.variant === v), dif, ber, rauw: R.varianten[v].rijst + Math.sign(dif) * 20, wat: 'rijst' }; }
    if (id === 'kip-oven') { const ber = App.aardBereid(0), dif = ber - 225; return { i: 1, dif, ber, rauw: 300 + Math.sign(dif) * 100, wat: 'aardappelen' }; }
    return { i: -1, dif: 0 };
  };

  const kopHtml = () => App.draden(v ? { za: '41 g', zo: '65 g' }[v] : R.kh, v ? { za: '49 g', zo: '51 g' }[v] : R.ei, R.gr, R.art, R.vlak);
  const kcalHtml = () => `<b>${v ? R.varianten[v].kcal : R.kcal} kcal</b> per portie`;

  function tabelHtml() {
    const D = dimmer(), metBereid = R.ing.some(x => x[3]);
    const rijen = R.ing.map(([naam, q, u, bereid, o = {}], i) => {
      if (o.variant && o.variant !== v) return '';
      const dim = i === D.i && D.dif; if (dim) { q = D.rauw; bereid = D.ber + ' g'; }
      const totaal = o.som ? (bereid ? App.nr(q * n) + ' g' : (n > 1 ? n + ' × ' : '') + q + ' ' + u) : App.hoev(q * n, u);
      const cellen = `<td>${totaal}</td>${metBereid ? `<td>${bereid || ''}</td>` : ''}`;
      if (o.som) return `<tr class="som"><td>${esc(naam)}</td>${cellen}</tr>`;
      const k = 'i' + i;
      return `<tr class="ing${af.has(k) ? ' af' : ''}"><td><label><input type="checkbox" class="vink" data-k="${k}"${af.has(k) ? ' checked' : ''}><span>${esc(o.variant ? 'Rijst, droog' : naam)}${dim ? '<small>aangepast</small>' : ''}</span></label></td>${cellen}</tr>`;
    }).join('');
    const klaar = R.klaar ? `<tr class="som"><td>${esc(R.klaar[0])}</td><td>${n > 1 ? n + ' × ' : ''}${R.klaar[1]} g</td>${metBereid ? '<td></td>' : ''}</tr>` : '';
    return `<table class="tabel${metBereid ? ' drie' : ''}"><thead><tr><th scope="col">Ingrediënt</th><th scope="col">${teller(n)}</th>${metBereid ? '<th scope="col">Bereid p.p. (±)</th>' : ''}</tr></thead><tbody>${rijen}${klaar}</tbody></table>
      ${D.dif ? `<p class="noot dim">Je dimmer staat op ${D.dif > 0 ? 'extra' : 'minder'}: ${Math.abs(D.dif)} g ${D.wat} ${D.dif > 0 ? 'meer' : 'minder'} op je bord. De kcal en koolhydraten bovenaan zijn die van het boekje, zonder die aanpassing. <a href="#instellingen">Dimmer wijzigen</a></p>` : ''}`;
  }

  const smaakHtml = () => {
    const s = App.smaak(nu < DATA.start ? DATA.start : nu);
    if (!s.length) return '<p class="extra"><a href="#week-smaken">Kies je smaak van de week</a></p>';
    return s.map(k => { const S = DATA.smaken[k]; return `<div class="smaak">${App.art(S.art)}<p><a href="#week-smaken">${esc(S.naam)}</a><br>${esc(S.groenten)}<br>Kruiden: ${esc(S.kruiden)}</p></div>`; }).join('');
  };
  const knop = ([naam, min, max]) => { const t = naam === 'Per kant' ? 'Pannenkoeken, per kant' : naam; return `<button class="timerknop" data-timer="${esc(t)}|${min}|recept-${id}">${App.icoon('klok')}<span>${esc(naam)}: ${min} min</span></button>`; };
  /* Baked oats: het boekje geeft enkel een tijd voor 1 en voor 4 porties */
  const bakknop = () => {
    if (n === 1) return knop(['Baked oats', 25]);
    if (n === 4) return knop(['Baked oats', 35]);
    return knop(['Baked oats', n < 4 ? 25 : 35]) + `<p class="noot">Het boekje geeft geen tijd voor ${n} porties. Prik vanaf ${n < 4 ? 25 : 35} minuten met een mes en bak verder tot het er droog uitkomt.</p>`;
  };
  const stapHtml = (s, i) => { const k = 's' + i, x = af.has(k); return `<li class="stap${x ? ' af' : ''}"><label><input type="checkbox" class="sr" data-k="${k}"${x ? ' checked' : ''}><span class="num"><span>${i + 1}</span>${App.icoon('vink')}</span><span class="tekst">${esc(s.t)}</span></label>${s.smaak ? smaakHtml() : ''}${s.timer ? `<div class="timers">${id === 'baked-oats' ? bakknop() : s.timer.map(knop).join('')}</div>` : ''}</li>`; };

  const nootHtml = () => {
    if (!R.noot || (v && v !== 'zo')) return '';
    const D = dimmer(); let t = esc(R.noot[1]);
    if (D.dif) t = t.replace('70 g rijst', D.rauw + ' g rijst').replace('200 g rijst', D.ber + ' g rijst');
    return `<p><b>${esc(R.noot[0])}</b> ${t.replace('Zondag opladen', '<a href="#koken-zondag">Zondag opladen</a>')}</p>`;
  };

  const lijnHtml = () => `<section class="blok oven"><h2>In de oven</h2><p>Start zodra de aardappelen in de oven gaan.</p>
    <ol class="tijdlijn"><i class="vul" aria-hidden="true"></i>${R.tijdlijn.map(([m, t], i) => `<li style="--m:${m}"${i === R.tijdlijn.length - 1 ? ' class="eind"' : ''}><b>${m} min</b><span>${esc(t)}</span><time></time></li>`).join('')}</ol>
    <button class="knop breed" data-oven>${App.icoon('klok')}<span></span></button></section>`;

  const buur = (i, t, k) => IDS[i] ? `<a class="${k} vlak-${DATA.recepten[IDS[i]].vlak}" href="#recept-${IDS[i]}">${App.art(DATA.recepten[IDS[i]].art)}<span>${t}</span><b>${esc(DATA.recepten[IDS[i]].titel)}</b></a>` : '';
  const plek = IDS.indexOf(id), wissel = id === 'oats' || id === 'smoothie';
  root.innerHTML = `<header class="top vlak-${R.vlak}"><div class="balk">${terugknop()}${'wakeLock' in navigator ? `<button class="aan" data-aan aria-pressed="false">${App.schakelaar(false)}Scherm aan houden</button>` : ''}</div><div data-kop>${kopHtml()}</div></header>
    <section class="blok hoofd"><div class="titel"><h1>${esc(R.titel)}</h1><p class="kcal" data-kcal>${kcalHtml()}</p></div>${R.intro ? `<p>${esc(R.intro)}</p>` : ''}
      ${wissel ? `<nav class="keuze" aria-label="Oats of smoothie">${['oats', 'smoothie'].map(x => `<a href="#recept-${x}"${x === id ? ' aria-current="page"' : ''}>${esc(DATA.recepten[x].titel)}</a>`).join('')}</nav>` : ''}
      ${v ? `<div class="keuze" role="group" aria-label="Voor welke dag">${Object.entries(R.varianten).map(([k, x]) => `<button data-dag="${k}" aria-pressed="${k === v}">${esc(x.naam)}</button>`).join('')}</div>` : ''}
      <div class="porties" role="group" aria-label="Aantal porties"><button class="rond" data-p="-1" aria-label="Eén portie minder">${App.icoon('min')}</button><output aria-live="polite"></output><button class="rond" data-p="1" aria-label="Eén portie meer">${App.icoon('plus')}</button></div>
      <div data-tabel></div></section>
    ${R.tijdlijn ? lijnHtml() : ''}
    <section class="blok"><h2>Aan de slag</h2><ol class="kookstappen"></ol><div data-noot></div></section>
    <nav class="buren" aria-label="Andere recepten">${buur(plek - 1, 'Vorig recept', 'vorig')}${buur(plek + 1, 'Volgend recept', 'volgend')}</nav>`;

  const toonPorties = () => {
    $('.porties output', root).textContent = teller(n);
    $('[data-p="-1"]', root).disabled = n <= 1; $('[data-p="1"]', root).disabled = n >= 8;
    $('[data-tabel]', root).innerHTML = tabelHtml();
  };
  const toonStappen = () => { $('.kookstappen', root).innerHTML = R.stappen.map(stapHtml).join(''); $('[data-noot]', root).innerHTML = nootHtml(); };
  toonPorties(); toonStappen();

  /* Scherm aan houden: eerst proberen, want sommige browsers weigeren */
  const aanKnop = $('[data-aan]', root), toonAan = () => { aanKnop?.setAttribute('aria-pressed', schermAan === id); aanKnop?.firstElementChild.classList.toggle('aan', schermAan === id); };
  if (schermAan === id && aanKnop) App.wakker(true); else schermAan = null;
  toonAan();
  aanKnop?.addEventListener('click', async () => {
    if (schermAan === id) { schermAan = null; App.wakker(false); return toonAan(); }
    try { const l = await navigator.wakeLock.request('screen'); await l.release(); } catch { return App.toast('Dat laat je toestel hier niet toe'); }
    if (!root.isConnected) return;
    schermAan = id; App.wakker(true); toonAan();
  });

  root.addEventListener('click', e => {
    const p = e.target.closest('[data-p]'), d = e.target.closest('[data-dag]'), o = e.target.closest('[data-oven]');
    if (p) { n = Math.min(8, Math.max(1, n + +p.dataset.p)); App.set('porties', n); toonPorties(); if (id === 'baked-oats') toonStappen(); }
    if (d) { v = d.dataset.dag; dagKeuze = { datum: nu, v }; $$('[data-dag]', root).forEach(b => b.setAttribute('aria-pressed', b === d)); $('[data-kop]', root).innerHTML = kopHtml(); $('[data-kcal]', root).innerHTML = kcalHtml(); toonPorties(); toonStappen(); }
    if (o) startOven();
    /* de hele ingrediëntrij is raakvlak */
    const rij = e.target.closest('tr.ing'); if (rij && !e.target.closest('label')) $('input', rij).click();
  });
  root.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    e.target.checked ? af.add(k) : af.delete(k); App.set(klaarSleutel, [...af]);
    e.target.closest('tr,li').classList.toggle('af', e.target.checked);
  });

  if (!R.tijdlijn) return;
  function startOven() {
    const namen = OVEN.map(x => x[1]); App.set('timers', App.timers().filter(t => !namen.includes(t.naam)));
    /* startTimer maakt zijn id uit de milliseconde: wacht er telkens één, anders delen de timers een id */
    for (const [m, t] of OVEN) { App.startTimer(t, m, 'recept-' + id); const x = Date.now(); while (Date.now() === x); }
    App.toast('3 timers gestart: 10, 15 en 40 min'); toonOven();
  }
  function toonOven() {
    const T = OVEN.map(([, naam]) => App.timers().find(t => t.naam === naam)), eind = T[2], loopt = !!eind && eind.eind > Date.now(), start = eind && eind.eind - 40 * 6e4;
    const kn = $('[data-oven]', root); kn.disabled = loopt; $('.tijdlijn', root).classList.toggle('loopt', loopt); $('span', kn).textContent = loopt ? 'Timers lopen' : 'Start de 3 timers';
    $('.vul', root).style.setProperty('--m', eind ? Math.min(40, Math.max(0, (Date.now() - start) / 6e4)) : 0);
    $$('.tijdlijn li', root).forEach((li, i) => { const w = !eind ? null : i ? T[i - 1]?.eind ?? start + R.tijdlijn[i][0] * 6e4 : start; $('time', li).textContent = w ? klok(w) : ''; li.classList.toggle('voorbij', !!w && w <= Date.now()); });
  }
  toonOven(); const iv = setInterval(() => root.isConnected ? toonOven() : clearInterval(iv), 1000);
}
App.scherm('recept', { tab: 'koken', titel: p => DATA.recepten[p]?.titel || 'Recept', maak });
