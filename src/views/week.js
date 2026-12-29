/* Tab Week: zekeringkast, stroomkringen, smaken en de drie draden */
const { $, $$, esc, nr, icoon } = App;
const VRIJ = '2027-02-01', LAATSTE = App.maandagVan(DATA.eind);
const klem = m => m < DATA.start ? DATA.start : m > LAATSTE ? LAATSTE : m;
const deze = () => klem(App.maandagVan(App.vandaag()));
let gekozen = null, gekozenOp = null;
/* getal en eenheid blijven op dezelfde regel */
const nb = s => s.replace(/(\d) (?=(g|ml|kcal|banaan|uur|januari|februari|maart|april|mei)\b)/g, '$1\u00a0').replace(/ (?=\d+u)/g, '\u00a0');
const typeVan = s => DATA.dagen[App.dow(s)].type;
const datum = s => App.datumTekst(s).split(' ').slice(1).join(' ');
const bereik = m => { const z = App.plus(m, 6), a = datum(m), b = datum(z); return (a.split(' ')[1] === b.split(' ')[1] ? a.split(' ')[0] : a) + ' tot ' + b; };

const kop = (param, titel, tekst) => `<header class="kop"><nav class="keuze" aria-label="Je week">${[['', 'Zekeringkast'], ['smaken', 'Smaken'], ['draden', 'Draden']].map(([p, t]) => `<a href="#week${p && '-' + p}"${(param || '') === p ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><h1>${titel}</h1><p>${tekst}</p></header>`;

/* ---------- smaak kiezen: 1 per week, vanaf 1 februari 1 of 2 ---------- */
function kiesSmaak(m, na) {
  const vrij = m >= VRIJ, key = 'smaak.' + m, boek = Object.keys(DATA.smaken).find(k => DATA.smaken[k].week === m);
  let keuze = [...App.smaak(m)], veranderd = false;
  App.blad('Week van ' + datum(m), `<p class="noot">${vrij ? 'Kies je favoriet, of combineer er twee.' : 'In het boekje: ' + DATA.smaken[boek].naam + '. Kies gerust een andere.'}</p>
    <ul class="week-kies">${Object.entries(DATA.smaken).map(([k, s]) => `<li><button type="button" data-smaak="${k}">${App.art(s.art)}<span><b>${s.naam}</b>${s.groenten}</span><i class="bol">${icoon('vink')}</i></button></li>`).join('')}</ul>
    <button type="button" class="knop breed" data-sluit>Klaar</button>`, (d, sluit) => {
    d.classList.add('week-blad');
    const toon = () => $$('[data-smaak]', d).forEach(b => b.setAttribute('aria-pressed', keuze.includes(b.dataset.smaak)));
    toon();
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-smaak]'); if (!b) return; const k = b.dataset.smaak;
      if (vrij) { keuze = keuze.includes(k) ? keuze.filter(x => x !== k) : [...keuze, k].slice(-2); } else keuze = [k];
      App.set(key, !keuze.length || (!vrij && k === boek) ? null : keuze); veranderd = true; toon();
      if (!vrij) sluit();
    });
    d.addEventListener('close', () => { if (veranderd) na(); });
  });
}

/* ---------- #week ---------- */
function rij(s, metExtra) {
  const D = App.dag(s), nu = s === App.vandaag(), aan = D.type !== 'rust', eten = D.momenten.filter(m => m.soort === 'eten'), n = eten.filter(m => App.isKlaar(s, m.id)).length;
  return `<li><a href="#vandaag-${s}" class="zekering${aan ? ' aan' : ''}${nu ? ' nu' : ''}"${nu ? ' aria-current="date"' : ''}>
    <span class="dag"><b>${D.k}</b>${+s.slice(8)}</span><span class="rail">${App.schakelaar(aan, aan ? 'Trainingsdag' : 'Rustdag')}</span>
    <span class="wat">${nu ? '<em>Vandaag</em>' : ''}<b>${esc(D.avond)}</b><span>${esc(D.groenten)}. ${nb(esc(D.snack))}</span></span>
    <span class="waarde"><b>${nr(D.kcal + (metExtra ? D.kcalExtra : 0))} kcal</b><span>${D.eiwit} g eiwit</span></span>
    <span class="lampen"><span aria-hidden="true">${eten.map((_, i) => `<i${i < n ? ' class="aan"' : ''}></i>`).join('')}</span><span class="sr">${n} van ${eten.length} maaltijden afgevinkt</span></span></a></li>`;
}
function kastHtml(m) {
  const dagen = [0, 1, 2, 3, 4, 5, 6].map(i => App.plus(m, i)), nu = deze(), nrW = App.verschil(DATA.start, m) / 7 + 1, sm = App.smaak(m), n = m === nu;
  /* verder dan deze week hangt de extra af van het gewicht: niet voorspellen */
  const metExtra = m <= nu || m === VRIJ;
  const extra = [...new Set(dagen.map(App.extraKcal).filter(Boolean))], aangepast = dagen.some(s => App.dag(s).aangepast);
  const echtNu = App.maandagVan(App.vandaag()) === m;
  const noten = [];
  if (extra.length) noten.push(`Vanaf 5 februari komt er elke week 150 kcal per dag bij, tot je gewicht stabiel blijft. ${!metExtra ? 'De kcal hierboven zijn nog zonder die extra.' : 'Hierboven al meegeteld: ' + (extra.length > 1 ? `+${nr(extra[0])} kcal tot en met donderdag, +${nr(extra[1])} kcal vanaf vrijdag.` : `+${nr(extra[0])} kcal ${m === LAATSTE ? 'op maandag' : m === VRIJ ? 'per dag vanaf vrijdag' : 'per dag'}.`)}${metExtra && extra.includes(App.EXTRA_MAX) ? ` De app telt niet verder dan ${nr(App.EXTRA_MAX)} kcal.` : ''} <a href="#meterstand">Naar je meterstand</a>`);
  if (aangepast) noten.push('Je dimmer staat aan. Kcal en eiwit hierboven zijn de waarden uit het boekje, zonder die aanpassing.');
  if (m === LAATSTE) noten.push('Meet op 31 mei opnieuw en beslis dan of je in juni nog een maand doet. <a href="#meterstand">Naar je meterstand</a>');
  return `<div class="weekkiezer"><button class="rond" data-week="-7" aria-label="Vorige week"${m <= DATA.start ? ' disabled' : ''}>${icoon('links')}</button>
      <div aria-live="polite"><h2>${bereik(m)}</h2><p>${echtNu ? 'Deze week' : nrW <= 5 ? 'Week ' + nrW + ' van 5' : 'Na het schema'}</p></div>
      <button class="rond" data-week="7" aria-label="Volgende week"${m >= LAATSTE ? ' disabled' : ''}>${icoon('rechts')}</button></div>
    ${n ? '' : `<button class="terug" data-week="nu">${App.vandaag() < DATA.start ? 'Naar de eerste week' : 'Naar deze week'}</button>`}
    <button class="weeksmaak" data-kies="${m}">${sm.length ? sm.map(k => App.art(DATA.smaken[k].art)).join('') : ''}<span>Smaak van je lunch<b>${sm.length ? App.smaakNaam(sm) : 'Kies je smaak'}</b></span><u>${sm.length ? 'Wijzig' : 'Kies'}</u></button>
    <div class="kast"><i class="schroef"></i><i class="schroef"></i><i class="schroef"></i><i class="schroef"></i><ol>${dagen.map(s => rij(s, metExtra)).join('')}</ol></div>
    <div class="uitgang"><i class="tule" aria-hidden="true"></i><div class="lood" aria-hidden="true"></div><div class="tekst"><p>${nb(DATA.weekNoot).replace(/(Elke middag|Ontbijt:|Snack:)/g, '<b>$1</b>')}</p>${noten.map(t => `<p>${nb(t)}</p>`).join('')}</div>
      <svg width="44" height="34" viewBox="0 0 44 34" aria-hidden="true"><path class="d-geel" d="M10 0V14Q10 28 24 28H44"/><path class="d-groen" d="M10 0V14Q10 28 24 28H44"/><path class="d-blauw" d="M20 0V9Q20 18 29 18H44"/><path class="d-bruin" d="M30 0V4Q30 8 34 8H44"/></svg><div class="vlakloop" aria-hidden="true"></div></div>`;
}
const BANAAN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 4.500C2 15 9 22 20.500 18.500c1-.4.8-1.900-.3-2.100C14 15.500 9.500 11.500 7.500 4.300 7 2.900 4.800 3.100 4.500 4.500Z" fill="#ffd21f" stroke="#17201c" stroke-width="1.300" stroke-linejoin="round"/></svg>';
const FRUIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="10" r="5" fill="#33539c"/><circle cx="9" cy="9" r="1.500" fill="#1d2f63"/><circle cx="15.500" cy="14.500" r="4.600" fill="#d23b68"/></svg>';
function lijn(t) {
  const K = DATA.kringen[t], d = { rust: 1, training: 2, zondag: 0 }[t], dim = App.dag(App.plus(DATA.start, (d + 6) % 7)).aangepast;
  const extra = tijd => !dim ? '' : tijd === 'Middag' ? App.rijstBereid(d) + ' g rijst' : (t === 'training' ? tijd === '18u' : tijd === 'Avond') ? App.aardBereid(d) + ' g aardappelen' + (t === 'rust' ? ', niet op zaterdag' : '') : '';
  return `<section class="lijn" data-lijn="${t}"><header>${App.schakelaar(t !== 'rust')}<div><h3>${K.naam}</h3><p>${K.dagen}</p></div></header><ol>${K.stappen.map(([tijd, wat]) => {
    const snack = tijd.includes('snack'), tr = wat === 'Training', x = extra(tijd);
    return `<li class="${snack ? 'snack' : tr ? 'train' : ''}"><i class="halte">${snack ? (wat.includes('banaan') ? BANAAN : FRUIT) : tr ? icoon('halter') : ''}</i><b>${tijd}</b><span>${nb(wat)}</span>${x ? `<span class="dim">Met jouw dimmer: ${nb(x)}</span>` : ''}</li>`;
  }).join('')}</ol></section>`;
}
function week(root) {
  const v = App.vandaag(), type = v < DATA.start ? 'rust' : typeVan(v);
  if (!gekozen || gekozenOp !== v) { gekozen = deze(); gekozenOp = v; }
  root.innerHTML = kop(null, 'De zekeringkast', 'Hendel omhoog is een trainingsdag, omlaag een rustdag.') + `<div class="kastblok"></div>
    <section class="blok kringen"><h2 class="groot">Drie stroomkringen</h2><p>Eén snack per dag: 300 g magere platte kaas. Alle gewichten zijn bereid.</p>
      ${App.dimmer() ? '<p class="noot">Dit zijn de gewichten uit het boekje. Je dimmer staat op ' + (App.dimmer() < 0 ? 'minder op rustdagen' : 'extra op trainingsdagen') + ': je aangepaste portie staat erbij.</p>' : ''}
      <div class="keuze" role="group" aria-label="Kies een stroomkring">${Object.entries(DATA.kringen).map(([k, x]) => `<button type="button" data-kring="${k}">${x.naam}</button>`).join('')}</div>
      <div class="lijnen">${Object.keys(DATA.kringen).map(lijn).join('')}</div></section>
    <section class="tips">${DATA.tips.map(t => `<p><b>${t.v}</b> ${t.a}</p>`).join('')}</section>`;
  const kast = $('.kastblok', root);
  const tekenKast = () => { kast.innerHTML = kastHtml(gekozen); };
  const kring = t => { $$('[data-kring]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.kring === t)); $$('[data-lijn]', root).forEach(l => l.classList.toggle('open', l.dataset.lijn === t)); };
  tekenKast(); kring(type);
  root.addEventListener('click', e => {
    const w = e.target.closest('[data-week]'), k = e.target.closest('[data-kring]'), s = e.target.closest('[data-kies]');
    if (k) kring(k.dataset.kring);
    if (s) kiesSmaak(s.dataset.kies, () => { tekenKast(); $('[data-kies]', kast)?.focus({ preventScroll: true }); });
    if (w) { const q = w.dataset.week; gekozen = q === 'nu' ? deze() : klem(App.plus(gekozen, +q)); tekenKast(); const f = $(`[data-week="${q}"]`, kast); (f && !f.disabled ? f : $('[data-week]:not(:disabled)', kast)).focus({ preventScroll: true }); }
  });
}

/* ---------- #week-smaken ---------- */
function smaken(root) {
  const v = App.vandaag(), nu = deze(), bezig = v >= DATA.start && v <= App.plus(LAATSTE, 6), plan = [0, 7, 14, 21, 28].map(i => App.plus(DATA.start, i));
  const eind = nu >= VRIJ ? klem(App.plus(nu, 14)) : VRIJ, weken = []; for (let m = nu; m <= eind; m = App.plus(m, 7)) weken.push(m);
  const vlak = { italiaans: 'groen', kerrie: 'geel', mexicaans: 'roze', wok: 'paars' };
  const teken = () => {
    const actief = bezig ? App.smaak(nu) : [];
    root.innerHTML = kop('smaken', 'Zelfde bord, andere smaak', DATA.smaakNoot) + `<ul class="banden">${Object.entries(DATA.smaken).map(([k, s]) => {
      const w = plan.filter(m => App.smaak(m).includes(k)).map(datum), a = actief.includes(k);
      return `<li class="vlak-${vlak[k]}${a ? ' nu' : ''}">${App.art(s.art)}<div><h2>${s.naam}</h2>${a ? '<em>Deze week</em>' : ''}<p class="wk">${w.length ? nb( (w.length > 1 ? 'weken van ' : 'week van ') + (w.length > 1 ? w.slice(0, -1).join(', ') + ' en ' + w.at(-1) : w[0])) : 'niet ingepland'}</p><p><b>${s.groenten}</b></p><p>Kruiden: ${s.kruiden}</p></div></li>`;
    }).join('')}</ul>
    <section class="blok"><h2 class="groot">Jouw smaak per week</h2><p><b>Week van 1 februari:</b> ${DATA.smaakVrij.split(': ')[1]}</p><ul class="weken">${weken.map(m => { const s = App.smaak(m); return `<li><button type="button" data-kies="${m}"><span>Week van ${datum(m)}<b>${s.length ? App.smaakNaam(s) : 'Nog te kiezen'}</b></span><u>${s.length ? 'Wijzig' : 'Kies'}</u></button></li>`; }).join('')}</ul></section>
    <section class="blok"><a class="knop stil" href="#recept-weekendlunch">Recept voor de weekendlunch</a></section>`;
  };
  teken();
  root.addEventListener('click', e => { const b = e.target.closest('[data-kies]'); if (b) kiesSmaak(b.dataset.kies, () => { teken(); $(`[data-kies="${b.dataset.kies}"]`, root)?.focus({ preventScroll: true }); }); });
}

/* ---------- #week-draden ---------- */
function draden(root) {
  const balk = (titel, soort, max, w) => `<figure><figcaption><h3>${titel}</h3><span>${soort}</span></figcaption><dl>${w.map(([n, g]) => `<div><dt>${n}</dt><dd><i style="width:${g / max * 100}%"></i><b>${g} g</b></dd></div>`).join('')}</dl></figure>`;
  const zin = d => App.rijstBereid(d) + ' g rijst en ' + App.aardBereid(d) + ' g aardappelen';
  const [d0, d1, d2] = [1, 2, 0].map(zin);
  root.innerHTML = kop('draden', 'Drie draden naar je bord', DATA.dradenIntro + ' Je vindt deze kleuren terug in je recepten.') + `<div class="schema"><svg aria-hidden="true"><path class="d-bruin"/><path class="d-blauw"/><path class="d-geel"/><path class="d-groen"/></svg><div class="bord">${App.art('bord', 'Bord met kip, rijst en groenten')}</div><ul>${DATA.draden.map(d => `<li><h2>${d.titel}</h2><p>${nb(d.tekst).replace('300\u00a0g ’s', '300\u00a0g\u00a0’s')}</p></li>`).join('')}</ul></div>
    <section class="dimmer vlak-geel"><h2 class="groot">De bruine draad is je dimmer</h2><p>Zoveel weeg je af voor je kookt.</p><div class="balken">${balk('Rijst', 'droog, bij de lunch', 70, [['Rustdag', 40], ['Training', 70], ['Zondag', 70]])}${balk('Aardappelen', 'rauw, ’s avonds', 350, [['Rustdag', 200], ['Training', 350], ['Zondag', 300]])}</div>
    <p>Op zaterdag eet je ’s avonds pasta in plaats van aardappelen: 90 g droog.</p>${App.dimmer() ? `<p>Dit zijn de waarden uit het boekje. Met jouw dimmer schep je bereid op: ${nb(App.dimmer() < 0 ? 'op rustdagen ' + d0 + ' (zaterdag enkel de rijst)' : 'op di en do ' + d1 + ', op zondag ' + d2)}.</p>` : ''}<p><a href="#meterstand">Wanneer draai je aan de dimmer?</a></p></section>`;
  /* de draden volgen de echte hoogte van de tekst, ook bij grotere letters */
  const S = $('.schema', root), svg = $('svg', S), bord = $('.bord', S), li = $$('li', S), pad = $$('path', S);
  const leg = () => {
    if (!S.isConnected) { ro.disconnect(); return; }
    const W = S.clientWidth, y = li.map(l => l.offsetTop + l.parentNode.offsetTop + 6), b = bord.offsetWidth, cx = bord.offsetLeft + b / 2, r = Math.min(64, b * .4);
    bord.style.top = y[1] - b / 2 + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${S.clientHeight}`);
    pad[0].setAttribute('d', `M0 ${y[0]}H${cx - r}Q${cx} ${y[0]} ${cx} ${y[0] + r}V${y[1]}`);
    pad[1].setAttribute('d', `M0 ${y[1]}H${cx}`);
    for (const p of [pad[2], pad[3]]) p.setAttribute('d', `M0 ${y[2]}H${cx - r}Q${cx} ${y[2]} ${cx} ${y[2] - r}V${y[1]}`);
  };
  const ro = new ResizeObserver(leg); ro.observe(S); li.forEach(l => ro.observe(l)); leg();
}

App.scherm('week', { tab: 'week', titel: p => p === 'smaken' ? 'Smaken' : p === 'draden' ? 'Drie draden' : 'De zekeringkast', maak(root, param) { (param === 'smaken' ? smaken : param === 'draden' ? draden : week)(root); } });
