const { $, $$, esc, icoon } = App;
const EERSTE = { zo: '2027-01-03', wo: '2027-01-06' }, WEG = { zo: 'zondag', wo: 'woensdag' }, VLAK = { zo: 'roze', wo: 'groen' }, DOW = { zo: 0, wo: 3 };
const DRAAD = { kip: 'ei', gehakt: 'ei', pollak: 'ei', rijst: 'kh', aardappelen: 'kh', groenlunch: 'gr', groenavond: 'gr' };
const grams = n => App.kaal(n, 0) + ' g', hoofd = s => s[0].toUpperCase() + s.slice(1);
const taak = w => 'prep-' + w;
const laatste = w => { let d = EERSTE[w]; while (App.plus(d, 7) <= DATA.eind) d = App.plus(d, 7); return d; };
const inPlan = (w, d) => d < EERSTE[w] ? EERSTE[w] : d > laatste(w) ? laatste(w) : d;
const standaard = w => inPlan(w, App.prepDatum(w));
const link = (w, d) => '#koken-' + WEG[w] + (d === standaard(w) ? '' : '-' + d);
const wanneer = d => { const n = App.verschil(App.vandaag(), d); return n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n === -1 ? 'gisteren' : n > 0 ? 'over ' + n + ' dagen' : -n + ' dagen geleden'; };
const strook = (w, k = '') => `<div class="snoer vlak-${VLAK[w]} ${k}"><i></i><i></i><i></i>${App.art(DATA.prep[w].art)}</div>`;

/* Gram lezen. '1.234' en '1,234' (drie cijfers) zijn duizendtallen of kilo's op de weegschaal: allebei 1234 g. */
const leesGram = s => {
  let v = String(s ?? '').trim().toLowerCase().replace(/\s/g, ''), maal = 1;
  const e = v.match(/^([\d.,]+)(kg|kilo|gram|gr|g)$/); if (e) { v = e[1]; if (e[2][0] === 'k') maal = 1000; }
  if (maal === 1 && /^\d{1,2}[.,]\d{3}$/.test(v)) v = v.replace(/[.,]/, '');
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(v)) v = v.replace(/\./g, '');
  const n = App.lees(v); return n == null ? null : Math.round(n * maal * 10) / 10;
};
const toonIn = n => n == null ? '' : String(n).replace('.', ',');

/* ---------- overzicht ---------- */
function overzicht(root, naarAfwerking) {
  const nu = App.vandaag();
  const beurt = Object.keys(WEG).map(w => { let d = standaard(w); if (App.isKlaar(d, taak(w))) d = inPlan(w, App.plus(d, 7)); return { w, d, P: App.prep(w, d) }; }).sort((a, b) => a.d < b.d ? -1 : 1);
  const [een, twee] = beurt, bezig = b => App.keys('stap.' + b.d + '.').some(k => App.get(k)) || App.keys('gewogen.' + b.d + '.').length;
  const R = Object.entries(DATA.recepten), groepen = [...new Set(R.map(([, r]) => r.groep))];
  root.innerHTML = `
  <header class="kop"><h1>Koken</h1><div class="snel"><button data-spring="recepten">Recepten</button><button data-spring="afwerking">Afwerking</button><button data-spring="opwarmen">Opwarmen</button></div></header>
  <a class="beurt eerst" href="${link(een.w, een.d)}">${strook(een.w)}
    <div class="beurt-in"><p class="wanneer"><b>${hoofd(wanneer(een.d))}</b>, ${App.datumTekst(een.d)}</p><h2>${een.P.titel}</h2><p>${een.P.intro.split('. Weeg')[0].replace(/\.$/, '')}.</p>
    <p>Smaak: <b>${esc(App.smaakNaam(een.P.smaak))}</b></p><span class="knop breed">${App.fase(nu) === 'klaar' ? 'Bekijk de beurt' : bezig(een) ? 'Verder koken' : een.d <= nu ? 'Begin te koken' : 'Bekijk en leg klaar'}${icoon('rechts')}</span></div></a>
  <a class="beurt" href="${link(twee.w, twee.d)}">${strook(twee.w, 'laag')}<div class="beurt-in rij tussen"><div><h2>${twee.P.titel}</h2><p>${hoofd(App.datumTekst(twee.d))}</p></div>${icoon('rechts')}</div></a>
  <section id="k-recepten">${groepen.map(g => `<h2 class="groep">${esc(g)}</h2><ul class="recepten">${R.filter(([, r]) => r.groep === g).map(([id, r]) => `<li><a class="vlak-${r.vlak}" href="#recept-${id}">${App.art(r.art)}<span><b class="naam">${esc(r.titel)}</b><span>${esc(r.kcal)} kcal</span><span>${esc(r.ei)} eiwit</span></span>${icoon('rechts')}</a></li>`).join('')}</ul>`).join('')}</section>
  <section class="blok afw" id="k-afwerking">${afwerking(nu)}</section>`;
  root.addEventListener('click', e => { const b = e.target.closest('[data-spring]'); if (b) $('#k-' + b.dataset.spring, root).scrollIntoView({ block: 'start' }); });
  if (naarAfwerking) requestAnimationFrame(() => $('#k-afwerking', root)?.scrollIntoView());
}
const afwerking = nu => `<h2>Afwerking per avond</h2><table class="tabel"><thead><tr><th>Avond</th><th>Kruiden</th></tr></thead><tbody>${Object.entries(DATA.afwerking).map(([d, [wat, kruid]]) => `<tr${+d === App.dow(nu) ? ' class="nu"' : ''}><td>${DATA.dagen[d].k}, ${esc(wat.toLowerCase())}</td><td>${esc(kruid)}</td></tr>`).join('')}</tbody></table>
  <h3>Vrijdag vers</h3><p>${esc(DATA.vrijdagVers)}</p><h3 id="k-opwarmen">Opwarmen</h3><p>${esc(DATA.opwarmen)}</p>`;

/* ---------- kookmodus ---------- */
let wakkerAan = false;
function kookmodus(root, w, datum) {
  let P = App.prep(w, datum);
  const nu = App.vandaag(), vorige = App.plus(datum, -7), volgende = App.plus(datum, 7);
  const stapKey = i => 'stap.' + datum + '.' + i, weegKey = id => 'gewogen.' + datum + '.' + id, product = id => P.producten.find(p => p.id === id);
  const doosNaam = id => P.boxen.find(b => b.id === id).naam, naam = p => p.id === 'rijst' ? 'Rijst' : p.naam;
  const deelDoel = (p, id) => { const b = P.boxen.find(b => b.id === id); return b[DRAAD[p.id]].doel; };
  const smaken = P.smaak.map(k => DATA.smaken[k]);
  /* zelfde bewoording als het boekje, maar met de percentages van de dimmer */
  const hoeVerdeel = p => { if (!p.pct) return p.tekst; const dag = b => doosNaam(b).slice(0, 2), gr = {}; p.boxen.forEach((b, i) => { if (b !== p.rest) (gr[p.pct[i]] ||= []).push(dag(b)); }); const t = Object.entries(gr).map(([k, l]) => l.join(', ').replace(/, (\w)/g, (_, c) => ', ' + c.toLowerCase()) + ' ' + k + '%').join(', '); return t + ', ' + dag(p.rest).toLowerCase() + ' de rest'; };
  const avondGroen = () => P.boxen.filter(b => b.id.endsWith('a')).map(b => { const D = DATA.dagen[{ ma: 1, di: 2, wo: 3, do: 4, vr: 5 }[b.id.slice(0, 2)]]; return [D.k, D.groenten.toLowerCase()]; });
  const groenTekst = () => { const l = avondGroen(); return new Set(l.map(x => x[1])).size === 1 ? hoofd(l[0][1]) : l.map(x => x[0] + ': ' + x[1]).join('. '); };
  const vink = (id, lab) => `<input type="checkbox" class="vink" data-ok="${id}"${App.isKlaar(datum, id) ? ' checked' : ''}${lab ? ` aria-label="${esc(lab)}"` : ''}>`;

  const rauwLijst = () => P.producten.map(p => {
    const extra = p.vooraf ? (p.id === 'kip' ? 180 : lunchRijst()) : 0;
    const sub = p.id === 'groenlunch' ? (smaken.length ? smaken.map(s => s.groenten).join(' + ') : '') : p.id === 'groenavond' ? groenTekst() : extra ? `${grams(p.rauw - extra)} voor de doosjes, ${grams(extra)} voor je lunch` : '';
    return `<li><label>${vink('rauw-' + p.id)}<span><b>${esc(p.naam)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><b class="hv">${grams(p.rauw)}</b></label></li>`;
  }).join('') + `<li><label>${vink('rauw-olie')}<span><b>Olijfolie</b><small>${esc(P.olie[1])}</small></span><b class="hv">${esc(P.olie[0])}</b></label></li>`;
  const lunchRijst = () => App.rijstBereid(0) > 200 ? 90 : 70;

  const timer = (n, van) => `<button class="timerknop" data-timer="${esc(n)}|${van}">${icoon('klok')}${esc(n)}: ${van} min</button>`;
  const kruidTekst = t => esc(t).replace('kruiden van de week', '<a href="#week-smaken">kruiden van de week</a>');
  const bijStap = (soort, i) => soort === 'zo' && i === 0 && smaken.length ? `<p class="noot">${smaken.map(s => `${s.naam}: ${s.kruiden}`).map(esc).join('<br>')}</p>` : '';
  const knoppen = (s, soort, i) => { const l = (s.timer || []).map(([n, van]) => timer(n, van)); if (soort === 'zo' && i === 0) l.push(timer('Kip erbij', 5)); return l; };
  const stap = (s, i) => {
    const sub = s.sub && DATA.prep[s.sub[0]].stappen.slice(s.sub[1], s.sub[2]);
    const kn = sub ? [] : knoppen(s, w, i);
    if (s.naar === 'wegen') kn.unshift(`<button class="knop" data-spring="wegen">Naar wegen en verdelen</button>`);
    if (s.recept) kn.push(`<a class="knop stil" href="#recept-${s.recept}" data-porties="${s.porties}">${esc(DATA.recepten[s.recept].titel)}</a>`);
    return `<li><label><input type="checkbox" class="stapvink" data-n="${i + 1}" data-stap="${i}"${s.recept ? ' data-extra' : ''}${App.get(stapKey(i)) ? ' checked' : ''}><span>${kruidTekst(s.t)}</span></label>
      ${sub ? `<ol class="sub">${sub.map((x, j) => `<li><p>${kruidTekst(x.t)}</p>${bijStap('zo', j)}<div class="knoppen">${knoppen(x, 'zo', j).join('')}</div></li>`).join('')}</ol>` : bijStap(w, i)}
      ${kn.length ? `<div class="knoppen">${kn.join('')}</div>` : ''}</li>`;
  };

  /* weeghulp */
  const teWeinig = p => p.eigen && p.eigen <= p.vooraf;
  const verdeling = p => {
    const ok = p.perBox && !teWeinig(p);
    return `${p.vooraf ? `<div class="vooraf"><p><span class="num">1</span><span>Schep eerst <b>${grams(p.vooraf)}</b> af voor je lunch van zondag.</span></p><p><span class="num">2</span><span>Verdeel de rest${ok ? `: <b>${grams(p.eigen - p.vooraf)}</b>` : `, ongeveer ${grams(p.bereid - p.vooraf)}`}.</span></p></div>` : ''}
    <ul class="porties ${DRAAD[p.id]}${ok ? ' gemeten' : ''}" style="--n:${p.boxen.length}">${p.boxen.map((b, i) => `<li><i></i><span>${esc(doosNaam(b))}</span><b>${ok ? grams(p.perBox[b]) : '± ' + App.kaal(deelDoel(p, b), 0)}</b>${p.pct ? `<small>${p.pct[i] === 'rest' ? 'de rest' : p.pct[i] + '%'}</small>` : ''}</li>`).join('')}</ul>`;
  };
  const melding = p => { const g = p.eigen; if (!g) return ''; if (teWeinig(p)) return `Dat is te weinig om er eerst ${grams(p.vooraf)} af te scheppen.`; if (g > p.bereid * 1.5) return `Dat is veel meer dan ± ${grams(p.bereid)}. Zit de pot er nog bij?`; if (g < p.bereid * .6) return `Dat is veel minder dan ± ${grams(p.bereid)}. Klopt je gewicht?`; return ''; };
  const weegRij = p => `<li data-p="${p.id}"><div class="weeg-kop"><div><h3><span class="stip ${DRAAD[p.id]}"></span>${esc(naam(p))}</h3><p>${esc(hoeVerdeel(p))}</p></div>
      <label class="veld"><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" data-weeg="${p.id}" placeholder="± ${App.kaal(p.bereid, 0)}" value="${toonIn(p.eigen)}" aria-label="${esc(naam(p))}, bereid gewicht in gram" aria-describedby="m-${p.id}"><span>g</span></label></div>
    <p class="melding" id="m-${p.id}" role="status">${melding(p)}</p><div class="uit">${verdeling(p)}</div>
    <button class="potknop" data-pot aria-expanded="false">Pot meegewogen?</button>
    <div class="pot" hidden><label>Met pot<span class="veld"><input type="text" inputmode="decimal" autocomplete="off" data-bruto><span>g</span></span></label><span class="minteken" aria-hidden="true">−</span><label>Lege pot<span class="veld"><input type="text" inputmode="decimal" autocomplete="off" data-tarra value="${toonIn(App.get('tarra.' + p.id))}"><span>g</span></span></label></div></li>`;

  /* doosjes */
  const doosRegel = (p, soort) => p.doel == null ? `<li><i class="stip ${soort}"></i><span class="wat">${esc(p.naam)}, vrijdag vers</span></li>` : `<li><i class="stip ${soort}"></i><b>${grams(p.g || p.doel)}</b><span class="wat">${esc(p.naam)}</span></li>`;
  const doos = b => { const eigen = b.ei.g || b.kh.g || b.gr.g; return `<li class="${App.isKlaar(datum, 'doos-' + b.id) ? 'vol-doos' : ''}" data-doos="${b.id}">${App.art(b.art)}
    <label class="gevuld"><h3>${esc(b.naam)}</h3><span>Gevuld</span>${vink('doos-' + b.id, b.naam + ' gevuld')}</label>
    <div class="doos-in"><ul class="${eigen ? 'eigen' : ''}">${doosRegel(b.ei, 'ei')}${doosRegel(b.kh, 'kh')}${doosRegel(b.gr, 'gr')}</ul>${eigen ? `<p class="doel">Doel: ${[b.ei, b.kh, b.gr].filter(x => x.doel).map(x => App.kaal(x.doel, 0)).join(', ')} g</p>` : ''}${b.vries ? `<p class="soort">${icoon('sneeuw')}In de diepvries</p>` : ''}</div></li>`; };
  const lunchNu = () => P.sneller ? `<p class="lunch-nu"><b>Je lunch van zondag:</b> ${grams(130)} kip en ${grams(App.rijstBereid(0))} rijst, die je eerst afschepte. De groenten maak je zoals bij <a href="#recept-weekendlunch">Weekendlunch</a>.</p>` : '';

  /* afronden */
  const tel = () => { const st = P.stappen.map((s, i) => [i, s]).filter(([, s]) => !s.recept), open = st.filter(([i]) => !App.get(stapKey(i))).map(([i]) => i), dz = P.boxen.filter(b => !App.isKlaar(datum, 'doos-' + b.id)).length; return { open, dz }; };
  const einde = () => {
    if (datum > nu) return '';
    if (App.isKlaar(datum, taak(w))) return `<div class="blok einde af"><h2>${w === 'zo' ? 'Opgeladen' : 'Bijgeladen'}</h2><p>${P.titel} staat op klaar.</p><div class="knoppen"><a class="knop" href="#vandaag">Naar vandaag</a><button class="knop stil" data-klaar="0">Toch niet klaar</button></div></div>`;
    const { open, dz } = tel();
    if (!open.length && !dz) return `<div class="blok einde af"><h2>Alles zit in de doosjes</h2><button class="knop breed donker" data-klaar="1">Klaar</button></div>`;
    const l = [open.length && (open.length === 1 ? 'stap ' + (open[0] + 1) : open.length + ' stappen'), dz && dz + (dz === 1 ? ' doosje' : ' doosjes')].filter(Boolean).join(' en ');
    return `<div class="blok einde"><h2>Nog ${l}</h2><div class="knoppen">${open.length ? `<button class="knop" data-naarstap="${open[0]}">Naar stap ${open[0] + 1}</button>` : ''}<button class="knop stil" data-klaar="1">Toch klaar</button></div></div>`;
  };

  const extra = App.extraKcal(App.plus(datum, w === 'zo' ? 3 : 2)), d = App.dimmer();
  root.classList.add('kookmodus');
  root.innerHTML = `
  <header class="kop"><a class="terugknop" href="#koken">${icoon('links')}Koken</a><h1>${P.titel}</h1><p>${esc(P.intro)}</p></header>
  <div class="beurtkeuze">${vorige >= EERSTE[w] ? `<a class="rond" href="${link(w, vorige)}" aria-label="Vorige beurt, ${App.datumTekst(vorige)}">${icoon('links')}</a>` : '<span class="rond"></span>'}<p><b>${hoofd(App.datumTekst(datum))}</b><span>${hoofd(wanneer(datum))}</span></p>${volgende <= laatste(w) ? `<a class="rond" href="${link(w, volgende)}" aria-label="Volgende beurt, ${App.datumTekst(volgende)}">${icoon('rechts')}</a>` : '<span class="rond"></span>'}</div>
  ${strook(w, 'laag')}
  <nav class="delen" aria-label="Delen van deze kookbeurt">${[['rauw', 'Rauw'], ['stappen', 'Stappen'], ['wegen', 'Wegen'], ['doosjes', 'Doosjes']].map(([k, t]) => `<button data-spring="${k}">${t}<small></small></button>`).join('')}</nav>
  <section class="blok" id="k-rauw"><h2>Leg rauw klaar</h2>
    ${d ? `<p class="let">Je dimmer staat op ${d < 0 ? 'minder op rustdagen' : 'extra op trainingsdagen'}. Rijst en aardappelen zijn daarop aangepast.</p>` : ''}${extra ? `<p class="let">Vanaf 5 februari komt er elke week 150 kcal per dag bij. Dat zit niet in deze gewichten.</p>` : ''}
    ${w === 'zo' ? `<button class="sneller" role="switch" aria-checked="${P.sneller}">${App.schakelaar(P.sneller)}<span><b>Sneller op zondag</b><span>Kook je lunch van zondag mee: 180 g kip en ${lunchRijst()} g rijst extra.</span></span></button>` : ''}
    <ul class="rauw">${rauwLijst()}</ul></section>
  <section class="smaakvlak vlak-paars">${smaken.length ? smaken.map(s => `<div>${App.art(s.art)}<div><h3>${esc(s.naam)}</h3><p><b>${esc(s.groenten)}</b></p><p>Kruiden: ${esc(s.kruiden)}</p></div></div>`).join('') : `<h3>Kies je smaak</h3><p>${esc(DATA.smaakVrij.startsWith('Week van 1') && App.maandagVan(App.plus(datum, w === 'zo' ? 1 : 0)) === '2027-02-01' ? DATA.smaakVrij : 'Kies je favoriet, of combineer er twee.')}</p>`}<a href="#week-smaken">${smaken.length ? 'Alle smaken' : 'Smaak kiezen'}</a></section>
  <section class="blok" id="k-stappen"><h2>${P.stappenTitel}</h2>${'wakeLock' in navigator ? `<button class="wakker" role="switch" aria-checked="${wakkerAan}">${App.schakelaar(wakkerAan)}<b>Scherm aan houden</b></button>` : ''}<ol class="kstappen">${P.stappen.map(stap).join('')}</ol></section>
  <section class="weegdeel" id="k-wegen"><h2>Weeg en verdeel</h2><p>Weeg alles nadat het gaar is, zonder pot. Vul in wat de weegschaal zegt en je ziet hoeveel er in elk doosje gaat.</p><ul class="weeg">${P.producten.map(weegRij).join('')}</ul></section>
  <section class="doosdeel vlak-${w === 'zo' ? 'geel' : 'blauw'}" id="k-doosjes"><h2>${w === 'zo' ? 'In elk doosje' : 'Per maaltijd'}, bereid gewogen</h2><div class="lunchplek">${lunchNu()}</div><ul class="dozen">${P.boxen.map(doos).join('')}</ul><p class="uitleg"><b>${esc(P.noot[0])}</b> ${esc(P.noot[1])}</p></section>
  <div class="eindplek" aria-live="polite">${einde()}</div>
  <p class="blok"><a class="knop stil breed" href="#koken-afwerking">Afwerking per avond</a></p>`;
  if (wakkerAan) App.wakker(true);

  const R = s => $(s, root), spring = k => R('#k-' + k).scrollIntoView({ block: 'start' });
  const stand = () => {
    const pr = P.producten.length, vol = { rauw: [$$('.rauw input:checked', root).length, pr + 1], stappen: [$$('.stapvink:checked:not([data-extra])', root).length, P.stappen.filter(x => !x.recept).length], wegen: [P.producten.filter(p => p.eigen).length, pr], doosjes: [$$('.dozen input:checked', root).length, P.boxen.length] };
    for (const k in vol) { const b = R(`.delen [data-spring=${k}]`); $('small', b).textContent = vol[k].join('/'); b.classList.toggle('vol-deel', vol[k][0] === vol[k][1]); }
    const h = einde(), e = R('.eindplek'); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; }
  };
  const herDozen = () => P.boxen.forEach(b => { const li = R(`[data-doos=${b.id}]`), t = document.createElement('template'); t.innerHTML = doos(b); $('.doos-in', li).replaceWith($('.doos-in', t.content)); });
  const bewaarGewicht = (id, g) => { if ((App.get(weegKey(id)) ?? null) !== (g || null)) App.set(weegKey(id), g || null); P = App.prep(w, datum); $('.uit', R(`[data-p=${id}]`)).innerHTML = verdeling(product(id)); herDozen(); stand(); };
  const meld = (id, t) => { const m = R('#m-' + id); m.textContent = t; };
  const foutTekst = v => { const g = leesGram(v); return !v.trim() ? '' : g == null ? 'Vul een getal in, bijvoorbeeld 520.' : g <= 0 ? 'Vul een gewicht boven 0 g in.' : null; };

  root.addEventListener('input', e => {
    const t = e.target, li = t.closest('[data-p]'); if (!li) return; const id = li.dataset.p; meld(id, '');
    if (t.matches('[data-weeg]')) { bewaarGewicht(id, Math.max(0, leesGram(t.value) || 0)); $('[data-bruto]', li).value = ''; }
    else {
      const b = leesGram($('[data-bruto]', li).value), l = leesGram($('[data-tarra]', li).value);
      if (t.matches('[data-tarra]')) App.set('tarra.' + id, l || null);
      if (b != null && l != null && b > l) { const n = Math.round((b - l) * 10) / 10; $('[data-weeg]', li).value = toonIn(n); bewaarGewicht(id, n); }
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.ok) { App.zetKlaar(datum, t.dataset.ok, t.checked); t.closest('[data-doos]')?.classList.toggle('vol-doos', t.checked); return stand(); }
    if (t.dataset.stap) { App.set(stapKey(t.dataset.stap), t.checked); return stand(); }
    const li = t.closest('[data-p]'); if (!li) return; const id = li.dataset.p;
    if (t.matches('[data-weeg]')) return meld(id, foutTekst(t.value) ?? melding(product(id)));
    const bv = $('[data-bruto]', li).value, lv = $('[data-tarra]', li).value, b = leesGram(bv), l = leesGram(lv);
    meld(id, (bv.trim() && b == null) || (lv.trim() && l == null) ? 'Vul een getal in, bijvoorbeeld 520.' : b != null && l != null && b <= l ? 'Met pot moet meer wegen dan de lege pot.' : b != null && l != null ? melding(product(id)) : '');
  });
  root.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('.weeg input')) return; e.preventDefault(); const l = $$('.weeg input', root).filter(x => x.offsetParent && !x.matches('[data-tarra]') || x === e.target), n = l[l.indexOf(e.target) + 1]; n ? n.focus() : e.target.blur(); });
  root.addEventListener('click', e => {
    const z = s => e.target.closest(s); let b;
    if (b = z('[data-spring]')) return spring(b.dataset.spring);
    if (b = z('[data-naarstap]')) return R(`[data-stap="${b.dataset.naarstap}"]`).closest('li').scrollIntoView({ block: 'center' });
    if (b = z('[data-porties]')) return App.set('porties', +b.dataset.porties);
    if (b = z('[data-klaar]')) { const v = b.dataset.klaar === '1'; App.zetKlaar(datum, taak(w), v); stand(); $('.eindplek a, .eindplek button', root)?.focus({ preventScroll: true }); return; }
    if (b = z('[data-pot]')) { const pot = $('.pot', b.parentElement), open = pot.hidden; pot.hidden = !open; b.setAttribute('aria-expanded', open); if (open) $('[data-bruto]', pot).focus(); return; }
    if (b = z('.wakker')) {
      if (!wakkerAan) navigator.wakeLock.request('screen').then(l => l.release()).catch(() => { wakkerAan = false; App.wakker(false); b.setAttribute('aria-checked', false); $('.schakelaar', b).classList.remove('aan'); App.toast('Dat laat je toestel hier niet toe'); });
      wakkerAan = !wakkerAan; App.wakker(wakkerAan); b.setAttribute('aria-checked', wakkerAan); $('.schakelaar', b).classList.toggle('aan', wakkerAan); return; }
    if (b = z('.sneller')) {
      const aan = !P.sneller; App.set('sneller.' + datum, aan); P = App.prep(w, datum); b.setAttribute('aria-checked', aan); $('.schakelaar', b).classList.toggle('aan', aan);
      R('.rauw').innerHTML = rauwLijst(); R('.weeg').innerHTML = P.producten.map(weegRij).join(''); R('.lunchplek').innerHTML = lunchNu(); herDozen(); stand();
    }
  });
  stand();
  const kijk = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) $$('.delen button', root).forEach(b => b.dataset.spring === x.target.id.slice(2) ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); }), { rootMargin: '-35% 0px -60% 0px' });
  ['rauw', 'stappen', 'wegen', 'doosjes'].forEach(k => kijk.observe(R('#k-' + k)));
}

const ontleed = p => { const m = /^(zondag|woensdag)(?:-(\d{4}-\d\d-\d\d))?$/.exec(p || ''); if (!m) return null; const w = m[1] === 'zondag' ? 'zo' : 'wo', d = m[2], goed = d && App.iso(App.dat(d)) === d && App.dow(d) === DOW[w]; return [w, goed ? inPlan(w, d) : standaard(w)]; };
App.scherm('koken', { tab: 'koken', titel: p => { const o = ontleed(p); return o ? DATA.prep[o[0]].titel : 'Koken'; }, maak(root, param) { const o = ontleed(param); o ? kookmodus(root, ...o) : overzicht(root, param === 'afwerking'); } });
