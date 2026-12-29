/* Boodschappen: lijst per week. Hoeveelheden komen uit App.boodschappen, de verdeling van de groenten uit DATA.prep en DATA.recepten. */
const { $, $$, esc } = App;
const LAATST = App.maandagVan(DATA.eind);
const GROEPEN = [['Groenten en fruit', 'groen'], ['Vlees en vis', 'roze'], ['Zuivel en eieren', 'blauw'], ['Voorraadkast', 'geel'], ['Kruiden en smaakmakers', 'paars']];
let gekozen = null, gekozenOp = '', open = {}, zak;

const standaardWeek = () => {
  const v = App.vandaag(), m = App.maandagVan(v), w = [5, 6, 0].includes(App.dow(v)) ? App.plus(m, 7) : m;
  return w < DATA.start ? DATA.start : w > LAATST ? LAATST : w;
};
const personen = () => Math.min(4, Math.max(1, Math.round(+App.get('lijst.personen', 1)) || 1));
const klein = s => s.charAt(0).toLowerCase() + s.slice(1), groot = s => s.charAt(0).toUpperCase() + s.slice(1);
const splits = s => s.split(/, | en /).map(x => groot(x.replace(/^na het bakken /, '').trim())).filter(Boolean);
const som = (w, id) => DATA.prep[w].producten.find(p => p.id === id).rauw;
const ing = (r, n) => DATA.recepten[r].ing.find(i => i[0] === n)[1];

/* waar de 3,75 kg groenten van het boekje naartoe gaat */
function groenten(m) {
  const sm = App.smaak(m), soorten = sm.length ? sm.map(k => DATA.smaken[k].groenten).join(' + ') : '<a href="#week-smaken">Kies eerst je smaak</a>';
  const lunch = som('zo', 'groenlunch') + som('wo', 'groenlunch'), avond = som('zo', 'groenavond') + som('wo', 'groenavond');
  const perDag = [1, 2, 3, 4, 5].reduce((a, d) => { const g = DATA.dagen[d].groenten; (a[g] = a[g] || []).push(DATA.dagen[d].k.toLowerCase()); return a; }, {});
  return [
    ['Lunch, ma tot vr', lunch, soorten],
    ['Lunch, za en zo', 2 * ing('weekendlunch', 'Groenten'), soorten],
    ['Avond, ma tot vr', avond, Object.entries(perDag).map(([g, d]) => `${g} (${d.join(', ')})`).join('<br>') + '<br>Per avond ' + App.hoev(avond / 5 * personen(), 'g')],
    ['Pasta op zaterdag', ing('pasta', 'Ui, wortel, courgette'), 'Ui, wortel, courgette'],
    ['Kip uit de oven op zondag', ing('kip-oven', 'Groenten'), 'Soort kies je zelf']
  ];
}
function kruiden(m) {
  const uit = new Map(), bij = (lijst, waar) => splits(lijst).forEach(n => { const e = uit.get(n) || []; if (!e.includes(waar)) e.push(waar); uit.set(n, e); });
  App.smaak(m).forEach(k => bij(DATA.smaken[k].kruiden, 'lunch'));
  for (const d of [1, 2, 3, 4, 5]) bij(DATA.afwerking[d][1], DATA.dagen[d].naam + 'avond');
  bij('look, oregano', 'pasta'); bij('rozemarijn', 'kip uit de oven');
  return [...uit].map(([naam, w]) => ({ id: 'kruid-' + klein(naam).replace(/[^a-z]+/g, '-'), naam, groep: GROEPEN[4][0], sub: 'Voor ' + w.join(', ') }));
}
function artikels(m) {
  const p = personen(), metOntbijt = !!App.get('lijst.ontbijt', false), basis = App.boodschappen({ personen: p, maandag: m });
  const l = App.boodschappen({ personen: p, ontbijt: metOntbijt, maandag: m }).map(i => {
    const b = basis.find(x => x.id === i.id); let sub = '';
    if (i.id === 'snackfruit') sub = 'Ma, wo, vr en za';
    if (i.id === 'bananen') sub = 'Snack op di, do en zo. De reservebanaan voor zondag is niet meegeteld.';
    if (i.app) sub = i.id === 'ontbijtfruit' ? '' : 'Voor het ontbijt'; else if (b && i.q > b.q + 1e-6) sub = App.hoev(i.q - b.q, i.u) + ' daarvan voor het ontbijt';
    return { id: i.id, naam: i.naam, groep: i.groep, hv: App.hoev(i.q, i.u), sub };
  });
  return [...l, ...kruiden(m)];
}

App.scherm('boodschappen', {
  tab: 'boodschappen', titel: 'Boodschappen',
  maak(root) {
    clearTimeout(zak);
    if (gekozenOp !== App.vandaag()) { gekozen = null; gekozenOp = App.vandaag(); }
    const m = gekozen || standaardWeek(), sleutel = id => 'lijst.' + m + '.' + id, xk = 'lijst.extra.' + m;
    /* elk eigen artikel heeft een eigen sleutel, zodat twee toestellen elkaars artikels niet overschrijven; de oude lijst (array) wordt nog gelezen */
    const oud = () => { const e = App.get(xk, []); return Array.isArray(e) ? e.filter(x => x && x.id) : []; };
    const extras = () => { const l = new Map(oud().map(x => [String(x.id), x])); App.keys(xk + '.').forEach(k => { const id = k.slice(xk.length + 1), x = App.get(k); l.set(id, { id, t: x.t, ok: !!x.ok }); }); return [...l.values()].sort((a, b) => String(a.id) < String(b.id) ? -1 : 1); };
    const zetExtra = (id, v) => { App.set(xk + '.' + id, v); if (oud().some(x => String(x.id) === id)) App.set(xk, oud().filter(x => String(x.id) !== id)); };
    const isOk = id => !!App.get(sleutel(id));
    const verberg = () => !!App.get('lijst.verberg', false);
    const p = personen(), ontb = !!App.get('lijst.ontbijt', false), sm = App.smaak(m), extraK = App.extraKcal(m);
    const nu = m === standaardWeek();

    root.innerHTML = `<header class="kop"><h1>Boodschappen</h1>
      <nav class="weekkies" aria-label="Kies een week"><button class="rond" data-week="-7" aria-label="Vorige week"${m <= DATA.start ? ' disabled' : ''}>${App.icoon('links')}</button>
      <p><b>Week van ${esc(App.datumTekst(m).split(' ').slice(1).join(' '))}</b><span>${sm.length ? 'Lunch: ' + esc(App.smaakNaam(sm)) : 'Nog geen smaak gekozen'}</span></p>
      <button class="rond" data-week="7" aria-label="Volgende week"${m >= LAATST ? ' disabled' : ''}>${App.icoon('rechts')}</button></nav>
      ${nu ? '' : '<button class="terug" data-nu>Terug naar de lijst van nu</button>'}</header>
      <div class="stand"><div class="stand-in"><div class="kabel" role="progressbar" aria-valuemin="0" aria-label="Gekocht"><span class="loop"><i></i><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M0 9h7l6-7h12a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H13l-6-7H0z"/><path d="M28 7h10M28 17h10"/></svg></span><span class="contact"></span></div>
      <div class="rij tussen"><b class="telling" aria-live="polite"></b><button class="verberg" data-verberg></button></div></div></div>
      <details class="opties"${open.opties ? ' open' : ''}><summary>Voor ${p} ${p === 1 ? 'persoon' : 'personen'}, ${ontb ? 'met' : 'zonder'} ontbijt<span>Aanpassen</span></summary><div class="stapel">
        <div><p id="lp">Aantal personen</p><div class="keuze" role="group" aria-labelledby="lp">${[1, 2, 3, 4].map(n => `<button data-p="${n}" aria-pressed="${n === p}">${n}</button>`).join('')}</div></div>
        <button class="ontbijt" data-ontbijt role="switch" aria-checked="${ontb}">${App.schakelaar(ontb)}<span><b>Ontbijt meetellen</b><br>De app telt dit op uit de recepten van je gekozen ontbijten.</span></button>
        <p class="noot">De lijst in het boekje geldt voor 1 persoon, zonder ontbijt en zonder kruiden. Die haalt de app uit de smaken en recepten. Voor meer personen vermenigvuldigt de app alles. De gewichten bij Koken blijven voor 1 persoon.</p></div></details>
      ${App.dimmer() ? `<p class="melding">Rijst en aardappelen zijn aangepast aan <a href="#instellingen">je dimmer</a>.</p>` : ''}
      ${extraK ? `<p class="melding">De extra ${App.nr(extraK)} kcal per dag van na 4 februari zit niet in deze lijst.</p>` : ''}
      <div class="lijst"></div>
      <section class="eigen blok"><h2>Zelf toevoegen</h2><ul class="rijen" data-extra></ul>
        <form class="rij"><label class="veld"><span class="sr">Artikel</span><input name="t" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Bv. koffie"></label><button class="knop" aria-label="Voeg toe">${App.icoon('plus')}</button></form></section>
      <section class="acties blok">${navigator.share ? `<button class="knop" data-deel>${App.icoon('deel')}Deel de lijst</button>` : ''}<button class="knop${navigator.share ? ' stil' : ''}" data-kopie>${App.icoon('kopie')}Kopieer de lijst</button><button class="knop stil" data-leeg>Alles uitvinken</button></section>`;

    const lijst = $('.lijst', root), eigen = $('[data-extra]', root);
    const alles = artikels(m);
    const rij = i => `<li class="${i.ok ? 'ok' : ''}"><label class="art-rij"><input type="checkbox" class="vink" data-id="${esc(i.id)}"${i.x ? ' data-x' : ''}${i.ok ? ' checked' : ''}><span class="n"><span class="naam">${esc(i.naam)}</span>${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</span>${i.hv ? `<b>${esc(i.hv)}</b>` : ''}</label>${i.x ? `<button class="rond" data-weg="${esc(i.id)}" aria-label="Verwijder ${esc(i.naam)}">${App.icoon('prullen')}</button>` : ''}${i.id === 'groenten' ? `<details class="verdeling"${open.groenten ? ' open' : ''}><summary>Welke groenten?</summary><dl>${groenten(m).map(([w, q, s]) => `<div><dt>${w}<b>${App.hoev(q * p, 'g')}</b></dt><dd>${s}</dd></div>`).join('')}</dl></details>` : ''}</li>`;
    const sorteer = l => [...l.filter(i => !i.ok), ...(verberg() ? [] : l.filter(i => i.ok))];

    function telling() {
      const e = extras(), n = alles.length + e.length, k = alles.filter(i => isOk(i.id)).length + e.filter(x => x.ok).length;
      const b = $('.kabel', root); b.style.setProperty('--deel', n ? k / n : 0); b.setAttribute('aria-valuemax', n); b.setAttribute('aria-valuenow', k); b.classList.toggle('vol-in', k === n);
      $('.telling', root).textContent = k === n ? 'Alles gekocht' : k + ' van ' + n + ' gekocht';
      const v = $('[data-verberg]', root); v.textContent = verberg() ? 'Toon gekocht' : 'Verberg gekocht'; v.setAttribute('aria-pressed', verberg());
      $$('.groep', root).forEach(g => { const l = alles.filter(i => i.groep === g.dataset.groep), o = l.filter(i => !isOk(i.id)).length; $('.over', g).textContent = o ? 'nog ' + o : 'klaar'; });
    }
    function tekenLijst() {
      const f = document.activeElement?.dataset?.id;
      lijst.innerHTML = GROEPEN.map(([g, kleur]) => {
        const l = alles.filter(i => i.groep === g).map(i => ({ ...i, ok: isOk(i.id) }));
        return `<section class="groep vlak-${kleur}" data-groep="${g}"><div class="rij tussen"><h2>${g}</h2><span class="over"></span></div><ul class="rijen">${sorteer(l).map(rij).join('')}</ul></section>`;
      }).join('');
      eigen.innerHTML = sorteer(extras().map(x => ({ id: x.id, naam: x.t, ok: !!x.ok, x: true }))).map(rij).join('');
      telling(); if (f) $(`[data-id="${CSS.escape(f)}"]`, root)?.focus({ preventScroll: true });
    }
    function alsTekst() {
      const r = ['Boodschappen, week van ' + App.datumTekst(m).split(' ').slice(1).join(' ') + ' (' + p + (p === 1 ? ' persoon' : ' personen') + ', ' + (ontb ? 'met' : 'zonder') + ' ontbijt)'];
      for (const [g] of GROEPEN) { const l = alles.filter(i => i.groep === g && !isOk(i.id)); if (!l.length) continue; r.push('', g); for (const i of l) { r.push('- ' + i.naam + (i.hv ? ': ' + i.hv : '')); if (i.id === 'groenten') groenten(m).forEach(([w, q, s]) => r.push('   ' + w + ', ' + App.hoev(q * p, 'g') + ': ' + s.replace(/<br>/g, '; ').replace(/<[^>]+>/g, ''))); } }
      const e = extras().filter(x => !x.ok); if (e.length) r.push('', 'Zelf toegevoegd', ...e.map(x => '- ' + x.t));
      return r.length > 1 ? r.join('\n') : null;
    }
    tekenLijst();

    root.addEventListener('change', e => {
      const v = e.target.closest('.vink'); if (!v) return; const id = v.dataset.id;
      if ('x' in v.dataset) zetExtra(id, { t: extras().find(x => String(x.id) === id)?.t, ok: v.checked }); else App.set(sleutel(id), v.checked);
      v.closest('li').classList.toggle('ok', v.checked); telling();
      /* pas na een korte rust laten zakken, zodat de rijen niet onder je vinger verspringen */
      clearTimeout(zak); zak = setTimeout(() => root.isConnected && tekenLijst(), 1400);
    });
    root.addEventListener('toggle', e => { if (e.target.isConnected) { if (e.target.matches('.opties')) open.opties = e.target.open; if (e.target.matches('.verdeling')) open.groenten = e.target.open; } }, true);
    const voegToe = e => { e.preventDefault(); const i = $('form input', root), t = i.value.trim(); if (!t) return i.focus(); zetExtra('x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), { t, ok: false }); i.value = ''; tekenLijst(); i.focus(); };
    /* in een gesandboxt kader komt er geen submit: vang ook Enter en de knop zelf op */
    $('form', root).addEventListener('submit', voegToe); $('form button', root).addEventListener('click', voegToe); $('form input', root).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) voegToe(e); });
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.week) { const w = App.plus(m, +d.week); gekozen = w < DATA.start || w > LAATST ? m : w; App.ververs(); $(`#scherm [data-week="${d.week}"]`)?.focus({ preventScroll: true }); }
      else if ('nu' in d) { gekozen = null; App.ververs(); }
      else if (d.p) { App.set('lijst.personen', +d.p); App.ververs(); $(`#scherm [data-p="${d.p}"]`)?.focus({ preventScroll: true }); }
      else if ('ontbijt' in d) { App.set('lijst.ontbijt', !ontb); App.ververs(); $('#scherm [data-ontbijt]')?.focus({ preventScroll: true }); }
      else if ('verberg' in d) { App.set('lijst.verberg', !verberg()); tekenLijst(); }
      else if (d.weg) { zetExtra(d.weg, null); tekenLijst(); App.toast('Verwijderd'); }
      else if ('deel' in d || 'kopie' in d) {
        const t = alsTekst(); if (!t) return App.toast('Alles is al gekocht');
        if ('kopie' in d) return App.kopieer(t);
        try { await navigator.share({ title: 'Boodschappen', text: t }); } catch (f) { if (f?.name !== 'AbortError') App.kopieer(t); }
      } else if ('leeg' in d) App.blad('Alles uitvinken?', `<div class="b-boodschappen stapel"><p>Alle vinkjes van deze week gaan weg. Je eigen artikels blijven staan.</p><button class="knop breed" data-ja>Alles uitvinken</button><button class="knop stil breed" data-sluit>Laat staan</button></div>`, (el, sluit) => $('[data-ja]', el).addEventListener('click', () => {
        App.keys('lijst.' + m + '.').forEach(k => App.set(k, null)); extras().filter(x => x.ok).forEach(x => zetExtra(String(x.id), { t: x.t, ok: false })); sluit(); tekenLijst(); App.toast('Alles staat weer open');
      }));
    });
  }
});
