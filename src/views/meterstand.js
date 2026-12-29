/* Meterstand: dagelijkse weging, verloop, vergelijking per week en de zeven vaste metingen uit het boekje. */
const { $, $$, esc } = App;
const GRENS = { kg: [30, 300, 'Gewicht', 'kg'], cm: [40, 250, 'Buikomtrek', 'cm'], vet: [2, 70, 'Vetpercentage', '%'] };
const ADVIES = App.plus(DATA.start, 14), KORT = s => App.datumTekst(s, true), LANG = s => App.datumTekst(s);
const DIM = { '-1': 'minder op rustdagen', 0: 'zoals het boekje', 1: 'extra op trainingsdagen' };
const een = n => App.nr(n, 1), rond = n => Math.round(n * 10 + 1e-7) / 10;
const VROEGST = App.plus(DATA.start, -28);
let gekozen = null, gekozenOp = '', lijstOpen = false;

/* {n: getal|null} of {fout} */
const keur = (tekst, soort) => {
  if (!String(tekst).trim()) return { n: null };
  const n = App.lees(tekst), [a, b, naam, u] = GRENS[soort];
  if (n === null) return { fout: 'Vul enkel een getal in, bijvoorbeeld ' + (soort === 'kg' ? '80,4' : soort === 'cm' ? '92,5' : '21,5') + '.' };
  if (n < a || n > b) return { fout: `${naam} moet tussen ${a} en ${b} ${u} liggen. Dit is niet bewaard.` };
  return { n: rond(n) };
};
/* verschil tussen de getoonde (afgeronde) waarden, zodat de som klopt met wat je ziet */
const scheelt = (a, b) => rond(rond(a) - rond(b));
const eraf = r => { return r > 0 ? een(r) + ' kg eraf' : r < 0 ? een(-r) + ' kg erbij' : 'gelijk gebleven'; };
const zet = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
const maandagen = tot => { const l = []; for (let m = DATA.start; m <= tot; m = App.plus(m, 7)) l.push(m); return l; };
/* een vergelijking telt pas met 3 wegingen in de week, of met een zelf ingevuld weekgemiddelde */
const genoeg = x => x.kg != null && (!x.auto || x.n >= 3);

document.addEventListener('visibilitychange', () => { if (document.hidden) $('.s-meterstand input:focus')?.dispatchEvent(new Event('change', { bubbles: true })); });

App.scherm('meterstand', {
  tab: 'meterstand', titel: 'Meterstand',
  maak(root) {
    const nu = App.vandaag(), momenten = DATA.meter.momenten;
    if (gekozenOp !== nu) { gekozen = null; gekozenOp = nu; }
    let dag = gekozen || nu;
    const S = DATA.meter.stekker, stekker = `<section class="uit"><h2>${S[0]}</h2><p>${S[1]}</p><div data-fase></div><div class="stroom" aria-hidden="true"><svg viewBox="0 0 200 60" preserveAspectRatio="none"><path class="d-bruin" d="M0 12H90C130 12 140 24 200 24"/><path class="d-blauw" d="M0 30H200"/><path class="d-geel" d="M0 48H90C130 48 140 36 200 36"/><path class="d-groen" d="M0 48H90C130 48 140 36 200 36"/></svg>${App.art('stekker')}${App.art('stopcontact')}</div></section>`;
    const rijHtml = ([d, vet]) => {
      const veld = (s, n) => `<label class="veld"><span class="sr">${n}, ${LANG(d)}</span><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-m="${s}" aria-describedby="n-${d}"><span>${GRENS[s][3]}</span></label>`;
      return `<li data-d="${d}"${d > nu ? ' class="later"' : ''}><b>${KORT(d)}</b>${d > nu ? `<span class="wacht">over ${App.verschil(nu, d)} ${App.verschil(nu, d) === 1 ? 'dag' : 'dagen'}</span>` : veld('kg', 'Gewicht') + veld('cm', 'Buikomtrek') + (vet ? veld('vet', 'Vetpercentage') : '<span class="geen" aria-label="geen vetmeting">–</span>')}<small id="n-${d}"></small></li>`;
    };
    root.innerHTML = `<header class="kop"><h1>Meterstand</h1>
      <div class="dagkies"><button class="rond" data-dag="-1" aria-label="Vorige dag">${App.icoon('links')}</button><h2 aria-live="polite"></h2><button class="rond" data-dag="1" aria-label="Volgende dag">${App.icoon('rechts')}</button></div>
      <div class="teller"><button data-stap="-0.1" aria-label="0,1 kg minder">${App.icoon('min')}</button><label><span class="sr">Je gewicht in kilogram</span><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-weging placeholder="–" aria-describedby="wm"><span>kg</span></label><button data-stap="0.1" aria-label="0,1 kg meer">${App.icoon('plus')}</button></div>
      <p id="wm" class="bericht" role="status"></p></header>
      <section class="blok verloop"><h2>Je verloop</h2><p class="lezing" aria-live="polite"></p><div class="grafiek"></div><div class="legende"></div></section>
      <section class="advies vlak-groen"></section>
      ${nu >= DATA.stop ? stekker : ''}
      <section class="metingen blok"><h2>Vaste metingen</h2><p>${DATA.meter.intro.replace('Weeg je elke ochtend nuchter. ', '')}</p>
        <div class="koppen" aria-hidden="true"><span></span><span>Gewicht</span><span>Buik</span><span>Vet</span></div><ul>${momenten.map(rijHtml).join('')}</ul>
        <p class="noot">De app berekent het gemiddelde uit je wegingen. Je mag het overschrijven. Maak het veld leeg en het gemiddelde komt terug.</p></section>
      <section class="blok wegingen"><details${lijstOpen ? ' open' : ''}><summary></summary><ul></ul></details></section>
      ${nu >= DATA.stop ? '' : stekker}`;

    const inv = $('[data-weging]', root), ber = $('#wm', root), graf = $('.grafiek', root);
    const zeg = (el, t, fout) => { el.textContent = t; el.classList.toggle('fout', !!fout); };
    const vorige = d => { const w = App.wegingen().filter(x => x[0] < d); return w.length ? w[w.length - 1] : null; };

    function standaardBericht() {
      const g = App.get('gewicht.' + dag), v = vorige(dag), mo = momenten.find(m => m[0] === dag);
      if (mo) return ber.classList.remove('fout'), zet2(ber, `<button data-naar="${dag}">Meet ${dag === nu ? 'vandaag' : 'die dag'} ook je buikomtrek${mo[1] ? ' en vetpercentage' : ''}</button>`);
      if (dag < DATA.start) return zeg(ber, 'Je plan start op maandag 4 januari. Wegingen van voordien tellen niet mee in de vergelijking.');
      zeg(ber, g != null && v && App.verschil(v[0], dag) === 1 ? 'Gisteren ' + een(v[1]) + ' kg. Een dagverschil zegt weinig, kijk naar je weekgemiddelde.' : g != null ? 'Bewaard.' : 'Weeg je elke ochtend nuchter.');
    }
    const zet2 = (el, h) => { el.innerHTML = h; };
    function tekenInvoer() {
      const g = App.get('gewicht.' + dag); inv.value = g == null ? '' : een(g); inv.removeAttribute('aria-invalid');
      $('.dagkies h2', root).textContent = dag === nu ? 'Vandaag, ' + LANG(dag) : LANG(dag).replace(/^./, c => c.toUpperCase());
      $('[data-dag="1"]', root).disabled = dag >= nu; $('[data-dag="-1"]', root).disabled = dag <= VROEGST; standaardBericht();
    }
    function bewaarWeging(tekst) {
      const k = keur(tekst, 'kg');
      if (k.fout) { inv.setAttribute('aria-invalid', 'true'); return zeg(ber, k.fout, true); }
      const oud = App.get('gewicht.' + dag); inv.removeAttribute('aria-invalid');
      if (k.n !== oud) { App.set('gewicht.' + dag, k.n); App.zetKlaar(dag, 'wegen', k.n != null); }
      inv.value = k.n == null ? '' : een(k.n); standaardBericht();
      const v = vorige(dag); if (k.n != null && v && App.verschil(v[0], dag) <= 14 && Math.abs(v[1] - k.n) >= 5) zeg(ber, `Bewaard, maar dat is ${een(Math.abs(v[1] - k.n))} kg verschil met ${KORT(v[0])}. Klopt het getal?`);
      if (k.n == null && oud != null) App.toast('Weging verwijderd');
      werkBij();
    }

    /* ---- vaste metingen: gericht bijwerken, nooit het veld waarin je typt ---- */
    function tekenMetingen() {
      const laatste = momenten.map(m => m[0]).filter(d => d <= nu).pop();
      momenten.forEach(([d], i) => {
        if (d > nu) return; const li = $(`[data-d="${d}"]`, root), x = App.meting(d);
        $$('input', li).forEach(f => { if (f === document.activeElement || f.getAttribute('aria-invalid')) return; const v = x[f.dataset.m]; f.value = v == null ? '' : een(v); if (f.dataset.m === 'kg') f.classList.toggle('auto', x.auto); });
        const nt = $('small', li); if (nt.classList.contains('fout')) return;
        const uit = [];
        if (x.kg == null) { if (d === DATA.start) uit.push('Eén weging volstaat'); else if (d === laatste) uit.push('Nog geen wegingen in de week ervoor'); }
        else uit.push(!x.auto ? 'zelf ingevuld' : d === DATA.start ? 'weging van die dag' : 'gemiddelde van ' + x.n + (x.n === 1 ? ' weging' : ' wegingen'));
        const ref = d === DATA.start ? null : d === DATA.stop ? DATA.start : d === DATA.eind ? DATA.stop : App.plus(d, -7), r = ref && App.meting(ref);
        if (x.kg != null && r?.kg != null) uit.push(eraf(scheelt(r.kg, x.kg)) + ' sinds ' + KORT(ref) + (i === 1 && scheelt(r.kg, x.kg) > 0 ? ' (vooral vocht)' : ''));
        nt.textContent = uit.join(', ').replace(/^./, c => c.toUpperCase());
      });
    }
    function bewaarMeting(f) {
      const li = f.closest('li'), nt = $('small', li), k = keur(f.value, f.dataset.m);
      if (k.fout) { f.setAttribute('aria-invalid', 'true'); return zeg(nt, k.fout, true); }
      f.removeAttribute('aria-invalid'); const nog = $('[aria-invalid]', li); if (!nog) nt.classList.remove('fout');
      App.set('meter.' + li.dataset.d + '.' + f.dataset.m, k.n);
      if (k.n != null) f.value = een(k.n); else if (f.dataset.m === 'kg') { const x = App.meting(li.dataset.d); f.value = x.kg == null ? '' : een(x.kg); }
      werkBij();
    }

    /* ---- advies ---- */
    function tekenAdvies() {
      const el = $('.advies', root), R = DATA.meter.regels, regel = i => `<p><b>${R[i][0]}</b> ${R[i][1]}</p>`, alle = `<details><summary>De regels uit het boekje</summary><div class="stapel">${R.map((_, i) => regel(i)).join('')}</div></details>`;
      if (nu > DATA.stop) { el.hidden = true; return; }
      const instel = `<a class="tekstlink" href="#instellingen">Bekijk je dimmer in de instellingen</a>`;
      if (nu < ADVIES) return zet(el, `<h2>Nog niet bijsturen</h2>${regel(0)}<p>Vanaf ${LANG(ADVIES)} vergelijkt de app je weekgemiddelden.</p>`);
      const m = App.maandagVan(nu), v = App.plus(m, -7), a = App.meting(v), b = App.meting(m);
      if (!genoeg(a) || !genoeg(b)) {
        const wat = [[a, v], [b, m]].filter(([x]) => !genoeg(x)).map(([x, d]) => `${x.n} ${x.n === 1 ? 'weging' : 'wegingen'} in de week voor ${KORT(d)}`).join(' en ');
        return zet(el, `<h2>Te weinig wegingen</h2><p>Voor een eerlijke vergelijking heeft de app minstens 3 wegingen per week nodig. Nu: ${wat}.</p><p>Vul gemiste dagen bovenaan aan, of typ zelf je weekgemiddelde bij de vaste metingen.</p>${alle}`);
      }
      const r = scheelt(a.kg, b.kg), dim = App.dimmer(), soort = r < .3 ? -1 : r > .6 ? 1 : 0;
      const kop = r > 0 ? een(r) + ' kg eraf' : r < 0 ? een(-r) + ' kg erbij' : 'Gelijk gebleven';
      let h = `<h2>${kop}</h2><p>Weekgemiddelde van ${KORT(m)} tegenover ${KORT(v)}, berekend door de app: ${een(a.kg)} naar ${een(b.kg)} kg.</p>`;
      if (r > 1) h += '<p>Dat is meer dan 1 kg in een week, meer dan het boekje wil. Blijft het zo of voel je je niet goed, praat dan met je huisarts.</p>';
      if (!soort) h += `<p>Dat valt binnen de 0,3 tot 0,6 kg per week uit het boekje. ${dim ? 'Laat de dimmer staan zoals hij staat.' : 'Je hoeft niets te veranderen.'} Zakt je kracht? Schep dan op trainingsdagen extra op.</p>`;
      else {
        h += regel(soort < 0 ? 1 : 2);
        if (dim === soort) h += `<p>Je dimmer staat al op ${DIM[soort]}.</p>`;
        else { const naar = dim ? 0 : soort; h += `${dim ? `<p>Je dimmer staat nu op ${DIM[dim]}. De app stelt voor om hem eerst terug te zetten.</p>` : ''}<button class="knop" data-dim="${naar}">Zet dimmer: ${DIM[naar]}</button>`; }
      }
      zet(el, h + instel + (soort ? '' : alle));
    }
    function tekenFase() {
      const el = $('[data-fase]', root); if (nu <= DATA.stop) return zet(el, nu === DATA.stop ? '<p class="nuover">Dat is vandaag. Vul ook je vaste meting in.</p>' : '');
      const st = App.get('stabiel'), x = App.extraKcal(nu);
      if (App.fase(nu) === 'klaar') return zet(el, '');
      zet(el, st ? `<p class="nuover">Stabiel sinds ${LANG(st)}. Je blijft op ${App.nr(x)} kcal extra per dag.</p><button class="knop stil" data-stabiel="">Toch niet stabiel</button>` : `<p class="nuover">Deze week: ${App.nr(x)} kcal extra per dag.${x >= App.EXTRA_MAX ? ' Verder telt de app niet.' : ''}</p><button class="knop stil" data-stabiel="${nu}">Mijn gewicht is stabiel</button>`);
    }
    function tekenWegingen() {
      const w = App.wegingen().reverse(), s = $('.wegingen', root); s.hidden = !w.length;
      $('summary', s).textContent = 'Alle wegingen (' + w.length + ')';
      zet($('ul', s), w.map(([d, kg]) => `<li><button class="pas" data-kies="${d}"><span>${KORT(d)}</span><b>${een(kg)} kg</b><span class="actie">Wijzig</span></button><button class="rond" data-weg="${d}" aria-label="Verwijder de weging van ${LANG(d)}">${App.icoon('prullen')}</button></li>`).join(''));
    }

    /* ---- grafiek ---- */
    let P = [], X, Y, sel = -1;
    function tekenGrafiek() {
      const W = Math.round(graf.clientWidth); if (!W) return;
      const eerst = App.plus(DATA.start, -7), dagen = App.wegingen().filter(x => x[0] >= eerst && x[0] <= nu);
      const wk = [...new Set([...maandagen(nu), ...momenten.map(m => m[0]).filter(d => d <= nu)])].sort().map(d => [d, App.meting(d).kg]).filter(x => x[1] != null);
      const s0 = App.meting(DATA.start).kg, lees = $('.lezing', root), leg = $('.legende', root); sel = -1;
      const start0 = nu >= DATA.start ? s0 : null;
      if (!dagen.length && !wk.length) { graf.innerHTML = ''; leg.innerHTML = ''; lees.textContent = 'Na je eerste weging verschijnt hier je lijn.'; P = []; return; }
      const L = 44, Rm = 16, T = 28, B = 30, H = Math.min(320, Math.max(250, Math.round(W * .62)));
      const alleD = [...dagen, ...wk].map(x => x[0]).sort(), x0 = alleD[0] < DATA.start ? alleD[0] : DATA.start, x1 = [DATA.stop, alleD[alleD.length - 1]].sort()[1], n = App.verschil(x0, x1);
      const wkn = App.verschil(DATA.start, DATA.stop) / 7, wd = [...dagen, ...wk].map(x => x[1]); if (start0 != null) wd.push(start0, start0 - .6 * wkn);
      let lo = Math.min(...wd), hi = Math.max(...wd); if (hi - lo < 1) { lo -= .5; hi += .5; }
      const st = [.5, 1, 2, 5, 10, 20, 50].find(q => (hi - lo) / q <= 6) || 100; lo = Math.floor((lo - st * .15) / st) * st; hi = Math.ceil((hi + st * .15) / st) * st;
      X = d => L + App.verschil(x0, d) / n * (W - L - Rm); Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
      let g = '';
      for (let v = lo; v <= hi + 1e-6; v += st) g += `<path class="raster" d="M${L} ${Y(v).toFixed(1)}H${W - Rm}"/><text x="${L - 8}" y="${(Y(v) + 4.5).toFixed(1)}" text-anchor="end">${App.nr(v, st < 1 ? 1 : 0)}</text>`;
      const maanden = n > 50, ticks = maandagen(x1);
      if (maanden) { const breed = (W - L - Rm) / (n / 30.4) > 34; ['2027-01-04', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01'].filter(d => d <= x1).forEach((d, i) => { if (breed || i % 2 === 0) g += `<text x="${X(d).toFixed(1)}" y="${H - 8}" text-anchor="middle">${App.datumTekst(d, true).split(' ')[2]}</text>`; }); }
      else ticks.forEach((d, i) => { const t = App.datumTekst(d, true).split(' '); g += `<path class="raster" d="M${X(d).toFixed(1)} ${H - B}v5"/><text x="${X(d).toFixed(1)}" y="${H - 8}" text-anchor="middle">${i === 0 || +t[1] < 8 ? t[1] + ' ' + t[2] : t[1]}</text>`; });
      if (start0 != null) { const a = X(DATA.start).toFixed(1), b = X(DATA.stop).toFixed(1), y = Y(start0).toFixed(1), h3 = Y(start0 - .3 * wkn).toFixed(1), h6 = Y(start0 - .6 * wkn).toFixed(1); g += `<path class="zone" d="M${a} ${y}L${b} ${h3}V${h6}Z"/><path class="rand" d="M${a} ${y}L${b} ${h3}M${a} ${y}L${b} ${h6}"/>`; }
      g += '<path class="kruisdraad" d=""/>' + dagen.map(([d, v]) => `<circle class="dagpunt" cx="${X(d).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${maanden ? 2.5 : 3.5}"/>`).join('');
      if (wk.length > 1) g += `<path class="lijn" d="M${wk.map(([d, v]) => X(d).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L')}"/>`;
      g += wk.map(([d, v]) => `<circle class="weekpunt" cx="${X(d).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${maanden ? 4 : 5.5}"/>`).join('');
      if (wk.length) { const [d, v] = wk[wk.length - 1], xx = X(d), rechts = xx > W - 74; g += `<text class="eind" x="${(xx + (rechts ? 0 : 2)).toFixed(1)}" y="${(Y(v) - 13).toFixed(1)}" text-anchor="${rechts ? 'end' : 'start'}">${een(v)}</text>`; }
      graf.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="Lijngrafiek van je gewicht: ${dagen.length} dagwegingen en ${wk.length} weekgemiddelden. Gebruik de pijltjes om de waarden te lezen.">${g}</svg>`;
      leg.innerHTML = `<span><svg width="12" height="12"><circle class="dagpunt" cx="6" cy="6" r="4"/></svg>dagweging</span><span><svg width="26" height="12"><path class="lijn" d="M0 6H26"/><circle class="weekpunt" cx="13" cy="6" r="4.500"/></svg>weekgemiddelde, op maandag</span>` + (start0 != null ? `<span><svg width="22" height="12"><rect class="zone" width="22" height="12"/><path class="rand" d="M0 1H22M0 11H22"/></svg>doel: 0,3 tot 0,6 kg per week eraf</span>` : nu >= DATA.start ? '<span>Vul bij de vaste metingen je gewicht van 4 januari in om de doelzone te zien.</span>' : '');
      const per = {}; dagen.forEach(([d, v]) => (per[d] = per[d] || {}).dag = v); wk.forEach(([d, v]) => (per[d] = per[d] || {}).wk = v); P = Object.keys(per).sort().map(d => [d, per[d]]);
      const l = wk[wk.length - 1]; lees.textContent = start0 != null && l && l[0] !== DATA.start ? eraf(scheelt(start0, l[1])).replace(/^./, c => c.toUpperCase()) + ' tussen 4 januari en ' + LANG(l[0]).split(' ').slice(1).join(' ') + '.' : 'Tik op de grafiek om een dag te lezen.';
    }
    function wijs(i) {
      if (!P.length) return; sel = Math.max(0, Math.min(P.length - 1, i)); const [d, w] = P[sel], x = X(d).toFixed(1);
      $('.kruisdraad', graf).setAttribute('d', `M${x} 28V${$('svg', graf).height.baseVal.value - 30}`);
      const t = []; if (w.dag != null) t.push(een(w.dag) + ' kg'); if (w.wk != null && d !== DATA.start) t.push('weekgemiddelde ' + een(w.wk) + ' kg'); else if (w.dag == null) t.push(een(w.wk) + ' kg');
      $('.lezing', root).textContent = LANG(d).replace(/^./, c => c.toUpperCase()) + ': ' + t.join(', ');
    }
    const bijPunt = e => { if (!P.length) return; const x = e.clientX - graf.getBoundingClientRect().left; let b = 0; P.forEach((p, i) => { if (Math.abs(X(p[0]) - x) < Math.abs(X(P[b][0]) - x)) b = i; }); wijs(b); };
    graf.addEventListener('pointerdown', bijPunt); graf.addEventListener('pointermove', bijPunt);
    graf.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); wijs(sel < 0 ? P.length - 1 : sel + s); } });

    function werkBij() { tekenGrafiek(); tekenAdvies(); tekenMetingen(); tekenWegingen(); tekenFase(); }
    const naarDag = d => { dag = d < VROEGST ? VROEGST : d > nu ? nu : d; gekozen = dag; tekenInvoer(); };
    tekenInvoer(); werkBij();
    let br = graf.clientWidth; const ro = new ResizeObserver(() => { if (!root.isConnected) return ro.disconnect(); if (graf.clientWidth !== br) { br = graf.clientWidth; tekenGrafiek(); } }); ro.observe(graf);

    root.addEventListener('change', e => { if (e.target === inv) bewaarWeging(inv.value); else if (e.target.dataset.m) bewaarMeting(e.target); });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
    root.addEventListener('focusin', e => { if (e.target.matches('input')) e.target.select(); });
    $('.wegingen details', root).addEventListener('toggle', e => { if (e.target.isConnected) lijstOpen = e.target.open; });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.dag) naarDag(App.plus(dag, +d.dag));
      else if (d.stap) { const h = App.lees(inv.value) ?? vorige(dag)?.[1]; if (h == null) { zeg(ber, 'Typ eerst je gewicht.'); inv.focus(); } else bewaarWeging(een(rond(h + +d.stap))); }
      else if (d.naar) { const f = $(`[data-d="${d.naar}"] [data-m="cm"]`, root); f?.focus({ preventScroll: true }); f?.scrollIntoView({ block: 'center' }); }
      else if ('dim' in d) { App.set('dimmer', +d.dim); App.toast('Dimmer: ' + DIM[+d.dim]); tekenAdvies(); $('.advies .tekstlink', root)?.focus({ preventScroll: true }); }
      else if ('stabiel' in d) { App.set('stabiel', d.stabiel || null); tekenFase(); $('[data-stabiel]', root)?.focus({ preventScroll: true }); }
      else if (d.kies) { naarDag(d.kies); scrollTo(0, 0); inv.focus({ preventScroll: true }); }
      else if (d.weg) App.blad('Weging verwijderen?', `<div class="b-meterstand stapel"><p>${LANG(d.weg).replace(/^./, c => c.toUpperCase())}: ${een(App.get('gewicht.' + d.weg))} kg</p><button class="knop breed" data-ja>Verwijder</button><button class="knop stil breed" data-sluit>Laat staan</button></div>`, (el, sluit) => $('[data-ja]', el).addEventListener('click', () => { App.set('gewicht.' + d.weg, null); App.zetKlaar(d.weg, 'wegen', false); sluit(); tekenInvoer(); werkBij(); App.toast('Weging verwijderd'); }));
    });
  }
});
