# Schakelschema

App voor op je gsm bij het boekje Schakelschema: eten per dag, vooruit koken, recepten, boodschappen en meterstand. Werkt offline. Wat je invult, blijft op je eigen toestel.

- `docs/`: de kant-en-klare app, voor GitHub Pages (branch `main`, map `/docs`)
- `src/`: broncode; inhoud staat in `src/data.js`
- `python3 build.py`: bouwt de app opnieuw naar `dist/` en `docs/`
- `node test/logica.js`: controleert de rekenlogica (Playwright nodig)
