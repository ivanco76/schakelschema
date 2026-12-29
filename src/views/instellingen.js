const { $, esc, icoon, nr } = App;
let installeer = null, hertekenen = null, vanwaar = 'vandaag';
const TERUG = { vandaag: 'Vandaag', week: 'Week', koken: 'Koken', recept: 'Recept', boodschappen: 'Lijst', meterstand: 'Meter' };
addEventListener('hashchange', e => { const h = new URL(e.oldURL).hash.slice(1) || 'vandaag'; if (h !== 'instellingen') vanwaar = /^[\w-]+$/.test(h) ? h : 'vandaag'; });
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installeer = e; hertekenen?.(); });
addEventListener('appinstalled', () => { installeer = null; App.toast('De app staat op je toestel'); hertekenen?.(); });

const R = DATA.meter.regels;
const STANDEN = [[-1, 'Minder op rustdagen', R[1]], [0, 'Zoals het boekje', R[0]], [1, 'Extra op trainingsdagen', R[2]]];
const BOEK = [['Maandag, woensdag, vrijdag', 1, 110, 195], ['Zaterdag', 6, 110, null], ['Dinsdag en donderdag', 2, 200, 345], ['Zondag', 0, 200, 225]];
const knopSvg = () => `<svg class="draai" viewBox="0 0 120 120" aria-hidden="true"><rect x="4" y="4" width="112" height="112" rx="18" fill="#fff" stroke="#17201c" stroke-width="4"/><path d="M29 38 23 32M60 25v-9M91 38l6-6" stroke="#17201c" stroke-width="5" stroke-linecap="round"/><g class="wijzer"><circle cx="60" cy="64" r="31" fill="#ffd21f" stroke="#17201c" stroke-width="4"/><path d="M60 56V40" stroke="#17201c" stroke-width="7" stroke-linecap="round"/></g></svg>`;
const effect = () => `<table class="tabel"><thead><tr><th>Bereid gewogen</th><th>Rijst</th><th>Aardappelen</th></tr></thead><tbody>${BOEK.map(([n, d, r, a]) => { const x = App.rijstBereid(d), y = a && App.aardBereid(d), c = (v, w) => v === null ? '–' : v === w ? nr(v) + ' g' : `<b class="anders">${nr(v)} g</b><small>was ${nr(w)} g</small>`; return `<tr><td>${n}</td><td>${c(x, r)}</td><td>${c(y, a)}</td></tr>`; }).join('')}</tbody></table>`;
const noot = () => App.dimmer() ? 'De kookgewichten en je boodschappenlijst volgen mee. De dagtotalen in kcal blijven die van het boekje.' : '';

function beginscherm() {
  let kader = true; try { kader = window.top !== window.self; } catch { }
  if (standalone() || kader) return '';
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
  const stap = (t, l) => `<div><h3>${t}</h3><ol class="stappen">${l.map((x, i) => `<li><span class="num">${i + 1}</span><span>${x}</span></li>`).join('')}</ol></div>`;
  const ip = stap('iPhone, in Safari', ['Tik op de deelknop, het vierkant met de pijl omhoog. Zie je die niet, tik dan eerst op de drie puntjes.', 'Kies <b>Zet op beginscherm</b>.', 'Tik op <b>Voeg toe</b>.']);
  const an = stap('Android, in Chrome', ['Tik rechtsboven op de drie puntjes.', 'Kies <b>App installeren</b> of <b>Toevoegen aan startscherm</b>.', 'Bevestig.']);
  return `<section class="vlak-blauw deel"><h2>Zet op je beginscherm</h2>${location.protocol.startsWith('http') ? '' : '<p><b>Je hebt de app nu als los bestand open.</b> Dit werkt pas als je de app via een webadres opent.</p>'}${installeer ? `<button class="knop breed" data-doe="installeer">${icoon('plus')}Installeer de app</button>` : `<div class="toestel">${ios ? ip + an : an + ip}</div>`}${ios || !installeer ? '<p class="noot">Op iPhone begint de app op je beginscherm met lege gegevens. Vulde je al iets in, maak dan eerst een reservekopie en zet die daar terug.</p>' : ''}</section>`;
}
const opslag = () => App.inCloud() ? ['goed', 'Bewaard op je Claude-account', App.opslagOk() ? 'Je gegevens staan ook op dit toestel.' : 'Enkel jij kunt ze zien.']
  : !App.opslagOk() ? ['slecht', 'Bewaren lukt niet', 'Je browser laat geen opslag toe, misschien door een privévenster. Wat je invult, verdwijnt als je de app sluit.']
  : ['goed', 'Bewaard op dit toestel', 'Wis je de gegevens van je browser, dan ben je ze kwijt. Maak af en toe een reservekopie.'];

function teken(root) {
  const d = App.dimmer(), o = App.get('ontbijt.standaard', 'oats'), [kl, t, u] = opslag();
  root.innerHTML = `<header class="kop"><a class="terugknop" href="#${vanwaar}">${icoon('links')}${TERUG[vanwaar.split('-')[0]] || 'Vandaag'}</a><h1>Instellingen</h1></header>
  <section class="deel" data-stand="${d}"><div class="rij tussen"><div><h2>Je dimmer</h2><p>Draai je koolhydraten bij.</p></div>${knopSvg()}</div>
    <div class="standen" role="radiogroup" aria-label="Stand van je dimmer">${STANDEN.map(([v, n, r]) => `<label><input type="radio" class="vink" name="dimmer" value="${v}"${v === d ? ' checked' : ''}><span><b class="naam">${n}</b><span><b>${esc(r[0])}</b> ${esc(r[1]).replace(/(\d) g\b/g, '$1&nbsp;g')}</span></span></label>`).join('')}</div>
    <div class="effect">${effect()}</div><p class="noot" id="i-noot">${noot()}</p></section>
  <section class="vlak-roze deel"><h2>Je vaste ontbijt</h2><p>Op het scherm Vandaag kan je per dag wisselen. Op zondag eet je pannenkoeken.</p><div class="keuze" role="group" aria-label="Je vaste ontbijt">${[['oats', 'Oats'], ['smoothie', 'Smoothie'], ['baked-oats', 'Baked oats']].map(([k, n]) => `<button data-ontbijt="${k}" aria-pressed="${k === o}">${n}</button>`).join('')}</div></section>
  ${beginscherm()}
  <section class="deel"><h2>Je gegevens</h2><p class="status ${kl}">${icoon(kl === 'goed' ? 'vink' : 'info')}<span><b>${t}.</b> ${u}</span></p>
    <div class="knoppen"><button class="knop" data-doe="bewaar">${icoon('deel')}Reservekopie bewaren</button><button class="knop stil" data-doe="kopieer">${icoon('kopie')}Kopieer als tekst</button><button class="knop stil" data-doe="terug">Reservekopie terugzetten</button></div></section>
  <section class="vlak-geel deel"><h2>Timers</h2><p>Een timer piept alleen als de app open is en je scherm aan staat. De app probeert je scherm wakker te houden zolang er een timer loopt. Vergrendel je je gsm of open je een andere app, zet dan ook een gewone kookwekker.</p></section>
  <section class="deel"><button class="wis" data-doe="wis">${icoon('prullen')}Alles wissen</button><p class="noot">Schakelschema loopt van 4 januari tot 4 februari 2027. De inhoud komt uit je boekje.</p></section>`;
}

async function bewaar() {
  const naam = 'schakelschema-' + App.vandaag() + '.json', data = App.exporteer();
  if (window.claude?.use) try { const dl = await window.claude.use('downloads'); if (dl) { await dl.save({ filename: naam, data }); App.toast('Reservekopie bewaard'); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { const f = new File([data], naam, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { await navigator.share({ files: [f], title: 'Schakelschema, reservekopie' }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  /* in een ingesloten pagina houdt de browser downloads stil tegen: geef dan de tekst */
  let kader = true; try { kader = window.top !== window.self; } catch { }
  if (kader) { App.kopieer(data); return; }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = url; a.download = naam; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3e4); App.toast('Reservekopie gedownload');
}

/* De kopie wint: core laat anders de nieuwste tijd winnen, en dan zet een kopie na 'alles wissen' niets terug. */
function leesKopie(tekst) {
  let o; try { o = JSON.parse(tekst); } catch { throw Error('Dit is geen volledige reservekopie. Kopieer alle tekst opnieuw.'); }
  if (o?.app !== 'schakelschema' || !o.data || typeof o.data !== 'object') throw Error('Dit is geen reservekopie van Schakelschema.');
  const nu = Date.now(), data = {}; let n = 0;
  for (const [k, x] of Object.entries(o.data)) if (x && typeof x === 'object' && 'v' in x && x.v !== null && k !== 'timers') { data[k] = { v: x.v, t: nu }; n++; }
  if (!n) throw Error('Deze reservekopie is leeg.');
  return { n, json: JSON.stringify({ ...o, data }) };
}
const terug = klaar => App.blad('Reservekopie terugzetten', `<div class="b-instellingen stapel"><p>Kies je bestand of plak de tekst. Wat in de kopie staat, vervangt wat je nu hebt.</p><label class="knop stil breed">Kies een bestand<input class="sr" type="file" accept=".json,.txt,application/json,text/plain"></label><label for="i-plak"><b>Of plak de tekst</b></label><textarea id="i-plak" class="kopie" rows="5" autocomplete="off" spellcheck="false"></textarea><p class="fout" role="alert" hidden></p><button class="knop breed" data-zet>Zet terug</button></div>`, (d, sluit) => {
  const fout = m => { const f = $('.fout', d); f.textContent = m; f.hidden = !m; };
  const zet = tekst => { try { const k = leesKopie(tekst); App.importeer(k.json, true); sluit(); App.toast('Teruggezet: ' + k.n + (k.n === 1 ? ' gegeven' : ' gegevens')); klaar(); } catch (e) { fout(e.message); } };
  $('input[type=file]', d).addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { zet(await f.text()); } catch { fout('Dit bestand kan niet gelezen worden.'); } e.target.value = ''; });
  $('[data-zet]', d).addEventListener('click', () => { const v = $('textarea', d).value.trim(); v ? zet(v) : fout('Plak eerst de tekst van je reservekopie.'); });
});
const wis = klaar => App.blad('Alles wissen?', `<div class="b-instellingen stapel"><p>Je afgevinkte maaltijden, metingen, gewogen porties, lijsten en instellingen verdwijnen. Zonder reservekopie krijg je ze niet terug.</p><button class="knop breed rood" data-ja>Ja, wis alles</button><button class="knop stil breed" data-sluit>Nee, behouden</button></div>`, (d, sluit) => {
  $('[data-ja]', d).addEventListener('click', () => { for (let i = 0, b; i < 50 && (b = $('#timers [data-weg]')); i++) b.click(); App.wisAlles(); sluit(); App.toast('Alles is gewist'); klaar(); });
});

App.scherm('instellingen', {
  tab: '', titel: 'Instellingen',
  maak(root) {
    const her = () => { if (root.isConnected) teken(root); };
    hertekenen = her; teken(root);
    root.addEventListener('change', e => {
      if (e.target.name !== 'dimmer') return; const v = +e.target.value; App.set('dimmer', v);
      $('[data-stand]', root).dataset.stand = v; $('.effect', root).innerHTML = effect(); $('#i-noot', root).textContent = noot();
    });
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ontbijt) { App.set('ontbijt.standaard', b.dataset.ontbijt); App.$$('[data-ontbijt]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
      const w = b.dataset.doe;
      if (w === 'bewaar') bewaar(); else if (w === 'kopieer') App.kopieer(App.exporteer()); else if (w === 'terug') terug(her); else if (w === 'wis') wis(her);
      else if (w === 'installeer' && installeer) { const p = installeer; installeer = null; try { await p.prompt(); await p.userChoice; } catch { } her(); }
    });
  }
});
