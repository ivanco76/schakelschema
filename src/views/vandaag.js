/* Startscherm: wat eet ik nu? */
const { $, $$, esc, icoon, nr } = App;
const hoofd = s => s[0].toUpperCase() + s.slice(1);
const isDatum = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && App.iso(App.dat(s)) === s;
const KORT = { oats: 'Oats', smoothie: 'Smoothie', 'baked-oats': 'Baked oats' };
/* vóór 4 januari bestaat er geen dagschema: toon dan de eerste dag */
const dagVan = p => { const s = isDatum(p) ? p : App.vandaag(); return s < DATA.start ? DATA.start : s; };
let open = new Set(), openDatum = '', opnieuw = null, laatst = null;

/* Welk moment is aan de beurt? Het eerste niet-afgevinkte waarvan de tijd niet voorbij is:
   een moment loopt tot een uur voor het volgende. */
const UUR = m => m.uur ?? 7;
function nuIndex(D, s) {
  const t = new Date(), u = t.getHours() + t.getMinutes() / 60, M = D.momenten;
  return M.findIndex((m, i) => !App.isKlaar(s, m.id) && (i === M.length - 1 || u < UUR(M[i + 1]) - 1));
}
const isNu = m => { const t = new Date(); return t.getHours() + t.getMinutes() / 60 >= UUR(m) - 1; };

function porties(m) {
  let rijen = '';
  if (m.porties) rijen = m.porties.map(([d, g, n]) => { const w = n.split(' '); return `<li class="d-${d}">${g ? `<b>${nr(g)} g</b> <span>${esc(n)}</span>` : `<b>${esc(hoofd(w[0]))}</b> <span>${esc(w.slice(1).join(' '))}</span>`}</li>`; }).join('');
  else if (m.recept) { const r = DATA.recepten[m.recept]; rijen = `<li class="d-kh"><b>${r.kh}</b> <span>koolhydraten</span></li><li class="d-ei"><b>${r.ei}</b> <span>eiwit</span></li><li class="d-gr"><b>${r.gr[0]}</b> <span>${r.gr[1]}</span></li>`; }
  return rijen ? `<div class="bord"><ul>${rijen}</ul>${m.art ? App.art(m.art, '', /^(doos|kip)/.test(m.art) ? 'laag' : '') : ''}</div>` : '';
}

function extra(m, D, s, vb) {
  let h = '';
  if (m.keuze && !vb) {
    const nu = App.ontbijt(s), std = App.get('ontbijt.standaard', 'oats');
    h += `<div class="keuze" role="group" aria-label="Kies je ontbijt">${m.keuze.map(k => `<button data-ontbijt="${k}" data-f="o-${k}" aria-pressed="${k === nu}">${KORT[k]}</button>`).join('')}</div>`;
    if (nu !== std) h += `<button class="link" data-standaard="${nu}" data-f="std">Maak ${esc(DATA.recepten[nu].titel.toLowerCase())} mijn vaste ontbijt</button>`;
  }
  if (m.smaak) { const a = App.smaak(s); h += a.length ? `<p><b>${esc(m.smaak)}:</b> ${esc(a.map(k => DATA.smaken[k].groenten.toLowerCase()).join(' + '))}. Kruiden: ${esc(a.map(k => DATA.smaken[k].kruiden).join(' + '))}.</p>` : `<a class="link" href="#week-smaken">Kies je smaak voor deze week</a>`; }
  if (m.id === 'avond') {
    if (m.detail && D.dow) h += `<p><b>Groenten:</b> ${esc(m.detail.toLowerCase())}</p>`;
    if (m.kruiden) h += `<p><b>Kruiden:</b> ${esc(m.kruiden.replace(/^(?!Prov)./, c => c.toLowerCase()))}</p>`;
    if (m.hoe) h += `<p>${esc(m.hoe)}</p>`;
    if (D.dow === 3) h += `<p><button class="timerknop" data-timer="Pollak, per kant|3">${icoon('klok')}3 min per kant</button></p>`;
    if (!m.recept && D.dow !== 3) h += `<p><b>Opwarmen:</b> ${esc(DATA.opwarmen.replace(/^Eén/, 'één'))}</p>`;
  }
  if (m.recept) h += `<a class="link" href="#recept-${m.recept}">${m.id === 'ontbijt' ? 'Zo maak je het' : 'Naar het recept'}${icoon('rechts')}</a>`;
  return h ? `<div class="extra">${h}</div>` : '';
}

function moment(m, i, D, s, nu, vb) {
  const klaar = !vb && App.isKlaar(s, m.id), eten = m.soort === 'eten', beurt = i === nu;
  const dicht = !vb && !beurt && (klaar || (nu >= 0 && i < nu)), uit = open.has(m.id), vol = !dicht || uit;
  const kcal = m.id === 'ontbijt' ? DATA.recepten[m.recept].kcal + ' kcal' : '';
  const naam = m.tijd + ': ' + m.titel;
  const knoop = vb ? `<span class="knoop"><i class="punt${m.soort === 'training' ? ' tr' : ''}">${m.soort === 'training' ? icoon('halter') : ''}</i></span>`
    : `<label class="knoop${m.soort === 'training' ? ' tr' : ''}"><input class="vink" type="checkbox" data-klaar="${m.id}" data-f="k-${m.id}"${klaar ? ' checked' : ''} aria-label="${esc(naam)}">${m.soort === 'training' ? icoon('halter') : ''}</label>`;
  const kop = dicht
    ? `<button class="regel" data-open="${m.id}" data-f="u-${m.id}" aria-expanded="${uit}"><span>${esc(m.tijd)}</span><b>${esc(m.titel)}</b>${icoon('rechts')}</button>`
    : `${beurt ? `<p class="tag">${isNu(m) ? 'Nu' : 'Hierna'}<span>${esc(m.tijd)}</span></p>` : `<p class="tijd">${esc(m.tijd)}</p>`}<h2>${esc(m.titel)}</h2>${kcal || (m.id === 'ontbijt' && D.dow === 0) || !eten && m.detail ? `<p class="sub">${esc([kcal, eten ? (D.dow === 0 ? m.detail.toLowerCase() : '') : m.detail].filter(Boolean).join(', '))}</p>` : ''}`;
  return `<li class="mom${klaar ? ' klaar' : ''}${beurt ? ' beurt' : ''}${dicht ? ' dicht' : ''}">${knoop}<div class="in">${kop}${vol && eten ? porties(m) + extra(m, D, s, vb) : ''}${beurt ? `<button class="knop breed" data-doe="${m.id}">${icoon('vink')}${eten ? 'Gegeten' : 'Gedaan'}</button>` : ''}</div></li>`;
}

const vroeg = { wegen: 1, pollak: 1 };
function taak(t, s) {
  const k = App.isKlaar(s, t.id), vink = `<label class="knoop"><input class="vink" type="checkbox" data-klaar="${t.id}" data-f="k-${t.id}"${k ? ' checked' : ''} aria-label="${esc(t.titel)}"></label>`;
  if (t.id === 'wegen') {
    const g = App.get('gewicht.' + s);
    return `<li class="mom taak wegen${k ? ' klaar' : ''}">${vink}<div class="in"><div class="weeg"><label for="v-gewicht">Weeg je nuchter</label><span class="veld"><input id="v-gewicht" data-f="gewicht" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="–" value="${typeof g === 'number' ? App.kaal(g, 1) : ''}"><span>kg</span></span></div><p class="fout" role="alert" hidden>Vul een gewicht tussen 30 en 300 kg in.</p>${t.detail ? `<a class="link" href="#meterstand">${esc(t.detail)}${icoon('rechts')}</a>` : ''}</div></li>`;
  }
  const tekst = `<span><b>${esc(t.titel)}</b>${t.detail ? `<small>${esc(t.detail)}</small>` : ''}</span>`;
  return `<li class="mom taak${k ? ' klaar' : ''}">${vink}<div class="in">${t.naar ? `<a class="regel" href="#${t.naar}">${tekst}${icoon('rechts')}</a>` : `<div class="regel">${tekst}</div>`}</div></li>`;
}

/* stopcontact met een ring: elk stuk is een maaltijd */
function contact(D, s, vb) {
  const e = D.momenten.filter(m => m.soort === 'eten'), n = vb ? 0 : e.filter(m => App.isKlaar(s, m.id)).length, C = 100 / e.length;
  const ring = e.map((m, i) => { const aan = !vb && App.isKlaar(s, m.id); return `<circle class="${aan ? 'aan' : ''}${laatst === m.id && aan ? ' net' : ''}" cx="60" cy="60" r="55" pathLength="100" stroke-dasharray="${C - 6} ${100 - C + 6}" stroke-dashoffset="${-(i * C + 3)}"/>`; }).join('');
  return `<figure class="contact"><div><svg viewBox="0 0 120 120" aria-hidden="true">${ring}</svg>${App.art('stopcontact')}</div>${vb ? '' : `<figcaption>${n === e.length ? 'Alles aangesloten' : `<b>${n} van ${e.length}</b> aangesloten`}</figcaption>`}</figure>`;
}

function strook(s, gekozen) {
  const ma = App.maandagVan(s), nu = App.vandaag();
  return `<nav class="strook" aria-label="Dagen van deze week">${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = App.plus(ma, i), d = DATA.dagen[App.dow(x)]; return `<a href="#${x === nu && App.fase(x) !== 'voor' ? 'vandaag' : 'vandaag-' + x}" data-f="d-${x}" class="${d.type === 'rust' ? '' : 'tr'}${x === nu ? ' nu' : ''}"${x === gekozen ? ' aria-current="date"' : ''} aria-label="${App.datumTekst(x)}, ${d.type === 'rust' ? 'rustdag' : 'trainingsdag'}${x === nu ? ', vandaag' : ''}"><span>${d.k}</span><b>${App.dat(x).getDate()}</b></a>`; }).join('')}</nav>`;
}
function balk(titel, vorige, volgende) {
  return `<div class="balk"><h1>${titel}</h1>${volgende ? `${vorige ? `<a class="rond" data-f="vorige" href="#${vorige}" aria-label="Vorige dag">${icoon('links')}</a>` : `<span class="rond uit">${icoon('links')}</span>`}<a class="rond" data-f="volgende" href="#${volgende}" aria-label="Volgende dag">${icoon('rechts')}</a>` : ''}<a class="rond" href="#instellingen" aria-label="Instellingen">${icoon('tandwiel')}</a></div>`;
}
const soortDag = D => D.type === 'rust' ? 'Rustdag' : D.type === 'training' ? 'Trainingsdag' : 'Training, nuchter';
const lijn = D => `<div class="lijnkop">${App.schakelaar(D.type !== 'rust')}<p><b>${soortDag(D)}</b><span>${nr(D.kcal)}${D.kcalExtra ? ' + ' + nr(D.kcalExtra) + ' kcal<br>' : ' kcal, '}${D.eiwit}&nbsp;g eiwit</span></p></div>`;

function meldingen(D, s) {
  let h = '';
  if (D.aangepast) h += `<a class="melding" href="#instellingen"><span><b>Je dimmer staat ${App.dimmer() < 0 ? 'lager' : 'hoger'}.</b> De porties zijn aangepast, het dagtotaal is nog dat van het boekje.</span>${icoon('rechts')}</a>`;
  if (s === DATA.stop) h += `<section class="stekker"><h2>${esc(DATA.meter.stekker[0])}</h2><p>${esc(DATA.meter.stekker[1])}</p></section>`;
  if (D.fase === 'na') {
    const st = App.get('stabiel'), vast = isDatum(st) && st <= s;
    h += `<section class="stekker"><h2>+${nr(D.kcalExtra)} kcal per dag</h2>${vast
      ? `<p>Je gewicht is stabiel sinds ${App.datumTekst(st)}. Je blijft op dit niveau.</p><button class="link" data-stabiel="" data-f="stabiel">Toch niet stabiel? Verder opbouwen</button>`
      : `<p>Bovenop het schema. Elke week komt er 150 kcal per dag bij, tot je gewicht stabiel blijft.${D.kcalExtra >= App.EXTRA_MAX ? ` De app telt niet verder dan ${nr(App.EXTRA_MAX)} kcal.` : ''}</p><p>Schatting van de app: 150 kcal is ongeveer 55 g bereide rijst en 100 g aardappelen samen.</p>${s === App.vandaag() ? `<button class="knop stil" data-stabiel="${s}" data-f="stabiel">Mijn gewicht is stabiel</button>` : ''}`}</section>`;
  }
  if (D.fase === 'klaar') h += `<section class="stekker"><h2>Het schema is rond</h2><p>Meet opnieuw en beslis of je in juni nog een maand doet. Je dagen blijven hier staan zoals in het boekje.</p><a class="knop stil" href="#meterstand">Naar je meterstand</a></section>`;
  return h;
}

function teken(root, param) {
  const nu = App.vandaag(), voor = App.fase(nu) === 'voor';
  const s = dagVan(param), vb = voor && !(isDatum(param) && param >= DATA.start);
  if (openDatum !== s) { open = new Set(); openDatum = s; laatst = null; }
  const D = App.dag(s), dagNu = s === nu, n = dagNu ? nuIndex(D, s) : -1, t = vb ? [] : App.taken(s);
  const link = x => x < DATA.start || x === nu ? 'vandaag' : 'vandaag-' + x;
  /* wat voorbij is, klapt samen tot één regel zodat het volgende bord meteen in beeld staat */
  const eerder = n > 1 ? D.momenten.slice(0, n) : [], uit = open.has('eerder');
  const tijdlijn = (eerder.length ? `<li class="mom dicht">${'<span class="knoop"><i class="punt"></i></span>'}<div class="in"><button class="regel" data-open="eerder" data-f="u-eerder" aria-expanded="${uit}"><span>Eerder</span><b>${eerder.filter(m => App.isKlaar(s, m.id)).length} van ${eerder.length} afgevinkt</b>${icoon('rechts')}</button></div></li>` : '')
    + D.momenten.map((m, i) => i < eerder.length && !uit ? '' : moment(m, i, D, s, n, vb)).join('');
  if (vb) {
    const rest = App.verschil(nu, DATA.start), za = App.plus(DATA.start, -2), zo = App.plus(DATA.start, -1);
    const stap = (x, id, titel, detail, naar) => { const k = App.isKlaar(x, id); return `<li class="mom taak${k ? ' klaar' : ''}${x === nu && !k ? ' beurt' : ''}">${id ? `<label class="knoop"><input class="vink" type="checkbox" data-klaar="${id}" data-datum="${x}" data-f="k-${id}"${k ? ' checked' : ''} aria-label="${esc(titel)}"></label>` : '<span class="knoop"><i class="punt"></i></span>'}<div class="in"><a class="regel" href="#${naar}"><span><small>${x === nu ? 'Vandaag' : hoofd(App.datumTekst(x))}</small><b>${esc(titel)}</b><small>${esc(detail)}</small></span>${icoon('rechts')}</a></div></li>`; };
    root.innerHTML = `<header class="kop">${balk(rest === 1 ? 'Morgen' : 'Nog ' + rest + ' dagen')}<div class="wie"><div><p class="datum">${rest === 1 ? 'Maandag 4 januari is je eerste dag. Vandaag laad je op.' : 'Maandag 4 januari gaat de schakelaar om.'}</p><div class="lijnkop">${App.schakelaar(false)}<p><b>Dit bereid je voor</b><span>Straks gemiddeld ${nr(DATA.kcalGemiddeld)} kcal per dag</span></p></div></div>${contact(D, s, true)}</div></header>
      <ol class="kring">${stap(za, 'lijst', 'Boodschappen doen', 'Voor je eerste week', 'boodschappen')}${stap(zo, 'prep-zo', DATA.prep.zo.titel, '3 lunches en 2 avondmaaltijden, smaak: ' + App.smaakNaam(App.smaak(DATA.start)), 'koken-zondag')}${stap(DATA.start, '', 'Eerste meting', 'Gewicht, buikomtrek en vetpercentage', 'meterstand')}</ol>
      <section class="voorbeeld"><h2>Zo ziet je eerste dag eruit</h2><p>Maandag 4 januari</p>${strook(s, null)}</section><div class="kaal">${lijn(D)}</div><ol class="kring">${tijdlijn}</ol>`;
  } else {
    /* nuchter wegen is na de ochtend niet meer het eerste wat telt */
    const boven = x => vroeg[x.id] && !(dagNu && (x.id === 'wegen' ? new Date().getHours() >= 11 : App.isKlaar(s, x.id) || new Date().getHours() >= 16));
    const later = t.filter(x => !boven(x)), tips = DATA.tips.filter(x => x.dagen.includes(D.dow));
    root.innerHTML = `<header class="kop">${balk(hoofd(D.naam), s === DATA.start && !voor ? null : link(App.plus(s, -1)), link(App.plus(s, 1)))}${strook(s, s)}<div class="wie"><div><p class="datum">${App.datumTekst(s).split(' ').slice(1).join(' ')}${dagNu ? ', vandaag' : ' <a class="terug" href="#vandaag">Naar vandaag</a>'}</p>${lijn(D)}</div>${contact(D, s)}</div></header>
      ${meldingen(D, s)}<ol class="kring">${t.filter(boven).map(x => taak(x, s)).join('')}${tijdlijn}</ol>
      ${later.length ? `<section class="ook"><h2>Ook ${dagNu ? 'vandaag' : 'op ' + D.naam}</h2><ul>${later.map(x => taak(x, s)).join('')}</ul></section>` : ''}
      <section class="tips">${tips.map(x => `<details><summary>${esc(x.v)}${icoon('rechts')}</summary><p>${esc(x.a)}</p></details>`).join('')}</section>`;
  }
}

App.scherm('vandaag', {
  tab: 'vandaag', titel: 'Vandaag',
  maak(root, param) {
    laatst = null;
    const s = () => openDatum; /* de dag in beeld, ook net na middernacht */
    const her = f => { teken(root, param); if (f) ($(`[data-f="${CSS.escape(f)}"]`, root) || $('[data-f=u-eerder]', root))?.focus({ preventScroll: true }); };
    opnieuw = () => { if (root.isConnected && !document.activeElement?.matches?.('input[type=text],textarea') && !$('dialog[open]')) her(document.activeElement?.dataset?.f); };
    const zet = (d, id, v) => { App.zetKlaar(d, id, v); open.delete(id); laatst = v ? id : null; her('k-' + id); };
    root.addEventListener('change', e => { const k = e.target.dataset.klaar; if (k) zet(e.target.dataset.datum || s(), k, e.target.checked); });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.doe) zet(s(), x.doe, true);
      else if (x.open) { open.has(x.open) ? open.delete(x.open) : open.add(x.open); her(x.f); }
      else if (x.ontbijt) { App.set('ontbijt.' + s(), x.ontbijt); her(x.f); }
      else if (x.standaard) { App.set('ontbijt.standaard', x.standaard); App.toast(DATA.recepten[x.standaard].titel + ' is nu je vaste ontbijt'); her('o-' + x.standaard); }
      else if ('stabiel' in x) { App.set('stabiel', x.stabiel || null); her('stabiel'); }
    });
    const gewicht = (e, af) => {
      if (e.target.id !== 'v-gewicht') return; const v = App.lees(e.target.value), leeg = !e.target.value.trim(), ok = v !== null && v >= 30 && v <= 300;
      $('.fout', root).hidden = !af || ok || leeg; e.target.setAttribute('aria-invalid', String(af && !ok && !leeg)); if (!ok && !leeg) return;
      App.set('gewicht.' + s(), ok ? v : null); App.zetKlaar(s(), 'wegen', ok);
      const vink = $('[data-klaar=wegen]', root); vink.checked = ok; vink.closest('.mom').classList.toggle('klaar', ok);
    };
    root.addEventListener('input', e => gewicht(e, false)); root.addEventListener('focusout', e => gewicht(e, true));
    root.addEventListener('keydown', e => { if (e.target.id === 'v-gewicht' && e.key === 'Enter') e.target.blur(); });
    teken(root, param);
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) opnieuw?.(); });
setInterval(() => { if (!document.hidden && new Date().getMinutes() % 30 === 0) opnieuw?.(); }, 6e4);
