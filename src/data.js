/* Alle inhoud komt letterlijk uit het boekje Schakelschema (pagina's 1-16). bron = paginanummer in het boekje. */
const DATA = {
  start: '2027-01-04', stop: '2027-02-04', eind: '2027-05-31', kcalGemiddeld: 1900, eiwitGemiddeld: 173,
  draden: [
    { id: 'kh', kleur: 'bruin', titel: 'Bruin: koolhydraten', tekst: 'De fase, en meteen je dimmer. Op di en do: rijst van 40 naar 70 g (droog), aardappelen van 200 naar 350 g (rauw). Zondag: 70 en 300 g.' },
    { id: 'ei', kleur: 'blauw', titel: 'Blauw: eiwit', tekst: 'De nul, elke dag ongeveer gelijk: gemiddeld 173 g uit kip, rund, vis, ei, platte kaas en whey.' },
    { id: 'gr', kleur: 'geelgroen', titel: 'Geel-groen: groenten en fruit', tekst: 'De aarding, nooit loskoppelen. Rauw gewogen: 250 g groenten bij de lunch en 300 g ’s avonds, op zaterdag 200 g in de pasta.' }
  ],
  dradenIntro: 'Een stopcontact is pas in orde als alle drie de draden aangesloten zijn. Je bord ook.',
  /* index = Date.getDay(): 0 = zondag */
  dagen: {
    1: { k: 'Ma', naam: 'maandag', type: 'rust', avond: 'Rundsgehakt en aardappelen', groenten: 'Prei en wortel', snack: 'Snack om 16u', kcal: 1735, eiwit: 169 },
    2: { k: 'Di', naam: 'dinsdag', type: 'training', avond: 'Kip en extra aardappelen', groenten: 'Wortel en broccoli', snack: 'Snack na training', kcal: 1995, eiwit: 177 },
    3: { k: 'Wo', naam: 'woensdag', type: 'rust', avond: 'Pollak en aardappelen', groenten: 'Prei en wortel', snack: 'Snack om 16u', kcal: 1725, eiwit: 170 },
    4: { k: 'Do', naam: 'donderdag', type: 'training', avond: 'Kip en extra aardappelen', groenten: 'Prei en wortel', snack: 'Snack na training', kcal: 1995, eiwit: 177 },
    5: { k: 'Vr', naam: 'vrijdag', type: 'rust', avond: 'Omelet en aardappelen', groenten: 'Prei en wortel', snack: 'Snack om 16u', kcal: 1815, eiwit: 164 },
    6: { k: 'Za', naam: 'zaterdag', type: 'rust', avond: 'Pasta met rundsgehakt', groenten: 'Ui, wortel, courgette', snack: 'Snack om 16u', kcal: 1955, eiwit: 176 },
    0: { k: 'Zo', naam: 'zondag', type: 'zondag', avond: 'Kip uit de oven', groenten: 'Aardappelen, groenten', snack: 'Snack om 16u', kcal: 1990, eiwit: 175 }
  },
  weekNoot: 'Elke middag kip met rijst en groenten. Ontbijt: oats of smoothie, op zondag pannenkoeken. Snack: 300 g magere platte kaas met 100 g fruit, op di, do en zo met 1 banaan.',
  kringen: {
    rust: { naam: 'Rustdag', dagen: 'Ma, wo, vr, za', stappen: [['Ochtend', 'Oats of smoothie'], ['Middag', 'Kip, 110 g rijst, groenten'], ['16u: snack', 'Platte kaas met 100 g fruit'], ['Avond', 'Avondeten van de dag']] },
    training: { naam: 'Training', dagen: 'Di, do', stappen: [['Ochtend', 'Oats of smoothie'], ['Middag', 'Kip, 200 g rijst, groenten'], ['18u', 'Kip, groenten, 345 g aardappelen'], ['21u', 'Training'], ['22u30: snack', 'Platte kaas met 1 banaan']] },
    zondag: { naam: 'Zondag', dagen: 'Nuchter trainen', stappen: [['Vooraf', '300–500 ml water, banaan in je tas'], ['9u', 'Training'], ['Nadien', 'Pannenkoeken, binnen 2 uur'], ['Middag', 'Kip, 200 g rijst, groenten'], ['16u: snack', 'Platte kaas met 1 banaan'], ['Avond', 'Kip uit de oven']] }
  },
  tips: [
    { id: 'honger', v: 'Honger ’s avonds?', a: 'Eet om 16u de helft van je platte kaas met het fruit, en na het avondeten de rest. Niet op di en do.', dagen: [1, 3, 5, 6, 0] },
    { id: 'slap', v: 'Slap voor de training op di of do?', a: 'Eet de banaan al om 20u15. Nadien enkel nog de platte kaas.', dagen: [2, 4] },
    { id: 'duizelig', v: 'Duizelig op zondag?', a: 'Stop, ga zitten en eet je reservebanaan. Gaat het niet snel over, train dan niet verder.', dagen: [0] }
  ],
  smaken: {
    italiaans: { naam: 'Italiaans', week: '2027-01-04', groenten: 'Courgette, paprika, ui', kruiden: 'oregano, look, citroen', art: 'smaak-italiaans' },
    kerrie: { naam: 'Kerrie', week: '2027-01-11', groenten: 'Bloemkool, wortel, ui', kruiden: 'kerriepoeder, gember, look', art: 'smaak-kerrie' },
    mexicaans: { naam: 'Mexicaans', week: '2027-01-18', groenten: 'Paprika, prei, boontjes', kruiden: 'komijn, gerookt paprikapoeder, limoen', art: 'smaak-mexicaans' },
    wok: { naam: 'Wok', week: '2027-01-25', groenten: 'Broccoli, wortel, witte kool', kruiden: 'gember, look, na het bakken sojasaus', art: 'smaak-wok' }
  },
  smaakNoot: 'Voor je lunch. Op zondag kook je al met de smaak van maandag.',
  smaakVrij: 'Week van 1 februari: kies je favoriet, of combineer er twee.',
  /* 1 persoon, zonder ontbijt. g/ml/st */
  boodschappen: [
    ['kip', 'Kipfilet', 1800, 'g', 'Vlees en vis'], ['gehakt', 'Mager rundsgehakt', 330, 'g', 'Vlees en vis'], ['pollak', 'Alaska pollak', 220, 'g', 'Vlees en vis'],
    ['eieren', 'Eieren', 3, 'st', 'Zuivel en eieren'], ['kaas', 'Magere platte kaas', 2250, 'g', 'Zuivel en eieren'], ['parmezaan', 'Parmezaan', 15, 'g', 'Zuivel en eieren'],
    ['groenten', 'Groenten', 3750, 'g', 'Groenten en fruit'], ['aardappelen', 'Aardappelen, geschild', 1600, 'g', 'Groenten en fruit'], ['snackfruit', 'Fruit voor de snack', 400, 'g', 'Groenten en fruit'], ['bananen', 'Bananen', 3, 'st', 'Groenten en fruit'],
    ['rijst', 'Rijst, droog', 370, 'g', 'Voorraadkast'], ['pasta', 'Pasta, droog', 90, 'g', 'Voorraadkast'], ['passata', 'Passata', 200, 'g', 'Voorraadkast'], ['olie', 'Olijfolie', 75, 'ml', 'Voorraadkast']
  ],
  afwerking: { 1: ['Rundsgehakt', 'Ui, look, tijm'], 2: ['Kip', 'Rozemarijn en look'], 3: ['Pollak', 'Citroen, dille, peper'], 4: ['Kip', 'Provençaalse kruiden'], 5: ['Omelet', 'Bieslook'] },
  vrijdagVers: 'Klop 3 eieren los en bak ze in 5 ml olie op matig vuur, tot ze volledig gestold zijn. Schep er 150 g magere platte kaas koud bij.',
  pollakVers: 'Dep de pollak droog en bak hem in 5 ml olie 3 tot 4 minuten per kant, tot hij in schilfers uiteenvalt.',
  opwarmen: 'Eén keer, tot alles dampend heet is.',
  /* Vooruit koken. verdeel[].rauw bepaalt de aandelen; 'rest' krijgt wat overblijft. r = eenheid rauw */
  prep: {
    zo: {
      titel: 'Zondag opladen', bron: 6, intro: 'Voor maandag tot woensdag: 3 lunches en 2 avondmaaltijden. Weeg na het koken, vul je gewicht in en verdeel dat.',
      art: 'prep-zondag', stappenTitel: 'Alles tegelijk aan',
      producten: [
        { id: 'kip', naam: 'Kipfilet', rauw: 720, bereid: 520, boxen: ['ma-l', 'di-l', 'di-a', 'wo-l'], tekst: '4 gelijke porties' },
        { id: 'gehakt', naam: 'Mager gehakt', rauw: 180, bereid: 130, boxen: ['ma-a'], tekst: 'Alles op maandag' },
        { id: 'rijst', naam: 'Rijst, droog', rauw: 150, bereid: 420, boxen: ['ma-l', 'di-l', 'wo-l'], delen: [40, 70, 40], rest: 'di-l', tekst: 'Ma, wo 27%, di de rest' },
        { id: 'aardappelen', naam: 'Aardappelen', rauw: 550, bereid: 540, boxen: ['ma-a', 'di-a'], delen: [200, 350], rest: 'di-a', tekst: 'Ma 36%, di de rest' },
        { id: 'groenlunch', naam: 'Groenten lunch', rauw: 750, bereid: 600, boxen: ['ma-l', 'di-l', 'wo-l'], tekst: '3 gelijke porties' },
        { id: 'groenavond', naam: 'Groenten avond', rauw: 600, bereid: 480, boxen: ['ma-a', 'di-a'], tekst: '2 gelijke porties' }
      ],
      olie: ['25 ml', '15 ml lunch, 10 ml avond'],
      boxen: [
        { id: 'ma-l', naam: 'Ma lunch', art: 'doos-ma-lunch', ei: ['kip', 130], kh: ['rijst', 110], gr: 200 }, { id: 'ma-a', naam: 'Ma avond', art: 'doos-ma-avond', ei: ['gehakt', 130], kh: ['aardappelen', 195], gr: 240 },
        { id: 'di-l', naam: 'Di lunch', art: 'doos-di-lunch', ei: ['kip', 130], kh: ['rijst', 200], gr: 200 }, { id: 'di-a', naam: 'Di avond', art: 'doos-di-avond', ei: ['kip', 130], kh: ['aardappelen', 345], gr: 240 },
        { id: 'wo-l', naam: 'Wo lunch', art: 'doos-wo-lunch', ei: ['kip', 130], kh: ['rijst', 110], gr: 200, vries: true }
      ],
      noot: ['Blauwe rand:', 'de lunch van woensdag gaat meteen in de diepvries.'],
      stappen: [
        { t: 'Oven op 200 °C. Snij de groenten en meng ze met olie en de kruiden van de week. Bak lunch en avond elk op een eigen plaat, 25 tot 30 minuten.', timer: [['Groenten', 25, 30]] },
        { t: 'Kruid de kip en leg ze in een ovenschaal. Zet die na 5 minuten bij de groenten en bak 20 tot 25 minuten, tot 75 °C in de kern.', timer: [['Kip in de oven', 20, 25]] },
        { t: 'Schil de aardappelen, snij ze in gelijke stukken en kook ze 15 tot 20 minuten. Kook intussen de rijst.', timer: [['Aardappelen', 15, 20]] },
        { t: 'Bak het gehakt gaar in een antikleefpan, zonder olie.' },
        { t: 'Weeg elk product apart, vul je gewicht in en verdeel.', naar: 'wegen' },
        { t: 'Spreid de rijst open, dan koelt hij snel af. Zet alles binnen het uur in de koelkast.', timer: [['In de koelkast', 60, 60]] },
        { t: 'Vries de lunch van woensdag in. Leg die dinsdagavond in de koelkast.' },
        { t: 'Zin in overnight oats? Maak meteen 3 potjes.', recept: 'oats', porties: 3 }
      ]
    },
    wo: {
      titel: 'Woensdag bijladen', bron: 8, intro: 'Voor donderdag en vrijdag: 2 lunches en het avondeten van donderdag. Plus aardappelen en groenten voor woensdag- en vrijdagavond.',
      art: 'prep-woensdag', stappenTitel: 'Pollak vers, rest vooruit',
      producten: [
        { id: 'kip', naam: 'Kipfilet', rauw: 540, bereid: 390, boxen: ['do-l', 'do-a', 'vr-l'], tekst: '3 gelijke porties' },
        { id: 'pollak', naam: 'Alaska pollak', rauw: 220, bereid: 175, boxen: ['wo-a'], tekst: 'Alles op woensdag' },
        { id: 'rijst', naam: 'Rijst, droog', rauw: 110, bereid: 310, boxen: ['do-l', 'vr-l'], delen: [70, 40], rest: 'do-l', tekst: 'Vr 36%, do de rest' },
        { id: 'aardappelen', naam: 'Aardappelen', rauw: 750, bereid: 735, boxen: ['wo-a', 'do-a', 'vr-a'], delen: [200, 350, 200], rest: 'do-a', tekst: 'Wo, vr 27%, do de rest' },
        { id: 'groenlunch', naam: 'Groenten lunch', rauw: 500, bereid: 400, boxen: ['do-l', 'vr-l'], tekst: '2 gelijke porties' },
        { id: 'groenavond', naam: 'Groenten avond', rauw: 900, bereid: 720, boxen: ['wo-a', 'do-a', 'vr-a'], tekst: '3 gelijke porties' }
      ],
      olie: ['30 ml', '20 ml groenten, 10 ml pan'],
      boxen: [
        { id: 'wo-a', naam: 'Wo avond', art: 'doos-wo-avond', ei: ['pollak', 175], kh: ['aardappelen', 195], gr: 240, vers: true }, { id: 'do-l', naam: 'Do lunch', art: 'doos-do-lunch', ei: ['kip', 130], kh: ['rijst', 200], gr: 200 },
        { id: 'do-a', naam: 'Do avond', art: 'doos-do-avond', ei: ['kip', 130], kh: ['aardappelen', 345], gr: 240 }, { id: 'vr-l', naam: 'Vr lunch', art: 'doos-vr-lunch', ei: ['kip', 130], kh: ['rijst', 110], gr: 200 },
        { id: 'vr-a', naam: 'Vr avond', art: 'doos-vr-avond', ei: ['omelet', null], kh: ['aardappelen', 195], gr: 240, vers: true }
      ],
      noot: ['Stippelrand:', 'pollak en omelet bak je op de dag zelf.'],
      stappen: [
        { t: 'Laat de pollak vanaf de ochtend ontdooien in de koelkast.' },
        { t: 'Volg stap 1 tot 3 van zondag voor groenten, kip, aardappelen en rijst, met de gewichten van woensdag.', sub: ['zo', 0, 3], timer: [['Groenten', 25, 30], ['Kip in de oven', 20, 25], ['Aardappelen', 15, 20]] },
        { t: 'Dep de pollak droog en bak hem in 5 ml olie 3 tot 4 minuten per kant, tot hij in schilfers uiteenvalt. Dat is je avondeten.', timer: [['Pollak, per kant', 3, 4]] },
        { t: 'Weeg, verdeel en zet de rest binnen het uur in de koelkast.', naar: 'wegen', timer: [['In de koelkast', 60, 60]] },
        { t: 'Zin in overnight oats? Maak meteen 2 of 3 potjes.', recept: 'oats', porties: 2 }
      ]
    }
  },
  /* ing: [naam, hoeveelheid 1 portie, eenheid, bereid per portie (optioneel), {opties}] ; 4 porties = x4 */
  recepten: {
    oats: { titel: 'Overnight oats', groep: 'Ontbijt', bron: 10, art: 'oats', vlak: 'roze', kcal: '560', kh: '53 g', ei: '49 g', gr: ['150 g', 'fruit'],
      ing: [['Halfvolle melk', 150, 'ml'], ['Magere platte kaas', 100, 'g'], ['Whey', 30, 'g'], ['Havermout', 40, 'g'], ['Fruit', 150, 'g'], ['Pindakaas', 10, 'g'], ['Chiazaad', 10, 'g']], klaar: ['Klaar (±)', 490],
      stappen: [{ t: 'Roer alles door elkaar en verdeel over potjes.' }, { t: 'Minstens 4 uur in de koelkast, maximaal 3 dagen.' }] },
    smoothie: { titel: 'Smoothie', groep: 'Ontbijt', bron: 10, art: 'smoothie', vlak: 'roze', kcal: '560', kh: '53 g', ei: '42 g', gr: ['150 g', 'fruit'],
      ing: [['Halfvolle melk', 250, 'ml'], ['Whey', 30, 'g'], ['Havermout', 40, 'g'], ['Fruit', 150, 'g'], ['Pindakaas', 10, 'g'], ['Chiazaad', 10, 'g']], klaar: ['Klaar (±)', 490],
      stappen: [{ t: 'Mix alles glad en drink hem meteen.' }] },
    'baked-oats': { titel: 'Baked oats', groep: 'Ontbijt', bron: 11, art: 'baked-oats', vlak: 'geel', kcal: '540', kh: '53 g', ei: '50 g', gr: ['150 g', 'fruit'],
      ing: [['Havermout', 50, 'g'], ['Whey', 30, 'g'], ['Ei', 1, 'st'], ['Magere platte kaas', 100, 'g'], ['Halfvolle melk', 80, 'ml'], ['Fruit', 150, 'g'], ['Bakpoeder', 0.5, 'tl']], klaar: ['Gebakken (±)', 400],
      stappen: [{ t: 'Oven op 180 °C. Vet de schaal licht in. Mix alles behalve het fruit, giet het in de schaal en schep het fruit erdoor.' }, { t: 'Bak 1 portie 25 minuten, 4 porties in een grote schaal 35 tot 40 minuten. Klaar als een mes er droog uitkomt.', timer: [['1 portie', 25, 25], ['4 porties', 35, 40]] }, { t: 'Over? Tot 3 dagen afgedekt in de koelkast.' }] },
    pannenkoeken: { titel: 'Pannenkoeken', groep: 'Ontbijt', bron: 12, art: 'pannenkoeken', vlak: 'blauw', kcal: '590', kh: '58 g', ei: '41 g', gr: ['150 g', 'fruit'], intro: 'Voor zondag, na je nuchtere training.',
      ing: [['Havermout', 60, 'g'], ['Eieren', 2, 'st'], ['Magere platte kaas', 100, 'g'], ['Bakpoeder', 0.5, 'tl'], ['Beslag (±)', 265, 'g', null, { som: true }], ['Olijfolie om te bakken', 5, 'ml'], ['Magere platte kaas erbovenop', 100, 'g'], ['Fruit erbovenop', 150, 'g']],
      stappen: [{ t: 'Mix het beslag glad en laat het 5 minuten rusten.', timer: [['Beslag rust', 5, 5]] }, { t: 'Bak in de olie 3 kleine pannenkoeken per portie, 2 minuten per kant op matig vuur.', timer: [['Per kant', 2, 2]] }, { t: 'Werk af met de rest van de platte kaas en het fruit.' }] },
    weekendlunch: { titel: 'Weekendlunch', groep: 'Weekend', bron: 13, art: 'weekendlunch', vlak: 'roze', kcal: '455 of 560', kh: '41 of 65 g', ei: '49 tot 51 g', gr: ['250 g', 'groenten'],
      varianten: { za: { naam: 'Zaterdag', kcal: '455', rijst: 40, bereid: 110 }, zo: { naam: 'Zondag', kcal: '560', rijst: 70, bereid: 200 } },
      ing: [['Kipfilet', 180, 'g', '130 g'], ['Rijst droog, op zaterdag', 40, 'g', '110 g', { variant: 'za' }], ['Rijst droog, op zondag', 70, 'g', '200 g', { variant: 'zo' }], ['Groenten', 250, 'g', '200 g'], ['Olijfolie', 5, 'ml', 'in de groenten']],
      stappen: [{ t: 'Neem de groenten en kruiden van de week. Kook de rijst.', smaak: true }, { t: 'Bak de kip op matig vuur, 6 tot 8 minuten per kant, tot 75 °C in de kern.', timer: [['Kip, per kant', 6, 8]] }, { t: 'Stoof intussen de groenten in de olie, 8 tot 10 minuten.', timer: [['Groenten', 8, 10]] }],
      noot: ['Sneller op zondag:', 'kook 180 g kip en 70 g rijst extra bij je mealprep. Schep eerst 130 g kip en 200 g rijst af voor je lunch, en verdeel daarna de rest zoals bij Zondag opladen.'] },
    pasta: { titel: 'Pasta op zaterdag', groep: 'Weekend', bron: 14, art: 'pasta', vlak: 'groen', kcal: '740', kh: '84 g', ei: '55 g', gr: ['200 g', 'groenten'],
      ing: [['Mager rundsgehakt', 150, 'g'], ['Passata', 200, 'g'], ['Ui, wortel, courgette', 200, 'g'], ['Olijfolie', 5, 'ml'], ['Saus klaar (±)', 400, 'g', '400 g', { som: true }], ['Pasta, droog', 90, 'g', '200 g'], ['Parmezaan', 15, 'g', '15 g']],
      stappen: [{ t: 'Snij de groenten fijn en stoof ze 8 minuten in de olie op matig vuur.', timer: [['Groenten', 8, 8]] }, { t: 'Bak het gehakt rul mee, tot je nergens nog roze ziet.' }, { t: 'Voeg passata, look en oregano toe. Laat 20 tot 30 minuten sudderen.', timer: [['Saus', 20, 30]] }, { t: 'Kook de pasta al dente. Weeg pasta en saus apart: 200 g pasta en 400 g saus per bord, met 15 g parmezaan.' }] },
    'kip-oven': { titel: 'Kip uit de oven', groep: 'Weekend', bron: 15, art: 'kip-oven', vlak: 'geel', kcal: '570', kh: '63 g', ei: '53 g', gr: ['300 g', 'groenten'],
      ing: [['Kipfilet', 180, 'g', '130 g'], ['Aardappelen, geschild', 300, 'g', '225 g'], ['Groenten', 300, 'g', '240 g'], ['Olijfolie', 5, 'ml']],
      stappen: [{ t: 'Oven op 200 °C. Snij de aardappelen in blokjes, meng met de olie en rozemarijn en zet ze in de oven.', timer: [['Tot de groenten erbij', 10, 10]] }, { t: 'Voeg na 10 minuten de groenten toe. Leg 5 minuten later de gekruide kip erbij, die nog 25 minuten meebakt.', timer: [['Tot de kip erbij', 5, 5], ['Kip bakt mee', 25, 25]] }, { t: 'Klaar bij 75 °C in de kern. Kook je voor 4? Verdeel over 2 bakplaten en reken wat extra tijd.' }],
      tijdlijn: [[0, 'aardappelen'], [10, 'groenten'], [15, 'kip'], [40, 'klaar']] }
  },
  meter: {
    intro: 'Weeg je elke ochtend nuchter. Noteer op maandag het gemiddelde van de voorbije week. Op 4 januari volstaat één weging. Meet je buik ter hoogte van je navel.',
    /* [datum, vet meten?] */
    momenten: [['2027-01-04', true], ['2027-01-11', false], ['2027-01-18', false], ['2027-01-25', false], ['2027-02-01', false], ['2027-02-04', true], ['2027-05-31', true]],
    regels: [['0,3 tot 0,6 kg per week eraf', 'is goed. Week 1 is vooral vocht, dus beslis pas na twee weken.'], ['Verlies je minder?', 'Schep op rustdagen 55 g rijst en 100 g aardappelen minder op.'], ['Verlies je meer, of zakt je kracht?', 'Schep op trainingsdagen evenveel extra op.']],
    stekker: ['Stekker uit op 4 februari', 'Vanaf 5 februari komt er elke week 150 kcal per dag bij, tot je gewicht stabiel blijft. Zo train je verder tot eind mei. Meet op 31 mei opnieuw en beslis dan of je in juni nog een maand doet.']
  }
};
