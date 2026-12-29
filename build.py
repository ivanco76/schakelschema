#!/usr/bin/env python3
"""Bouwt dist/schakelschema.html (1 los bestand) en dist/pwa/ (installeerbaar, offline)."""
import base64, glob, hashlib, json, os, re, shutil, zipfile
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R = lambda p: open(p, encoding='utf-8').read()
uri = lambda p, m: f'data:{m};base64,' + base64.b64encode(open(p, 'rb').read()).decode()
css = R('src/base.css').replace('%%DISPLAY%%', uri('src/display.woff2', 'font/woff2')).replace('%%BODY%%', uri('src/body.woff2', 'font/woff2'))
css += ''.join('\n/* %s */\n' % os.path.basename(f) + R(f) for f in sorted(glob.glob('src/views/*.css')))
# light-dark() bestaat pas vanaf Safari 17.5: elk paar wordt een gewone variabele per thema, zodat oudere toestellen ook kleuren krijgen
paren = {}
css = re.sub(r'light-dark\(((?:[^(),]|\([^()]*\))+),((?:[^(),]|\([^()]*\))+)\)', lambda m: 'var(--ld%d)' % paren.setdefault(m.groups(), len(paren)), css)
assert 'light-dark(' not in css, 'light-dark() met te diep geneste haakjes'
ld = lambda i: ''.join('--ld%d:%s;' % (n, k[i]) for k, n in paren.items())
css = ':root{%s}@media(prefers-color-scheme:dark){:root:not([data-theme=light]){%s}}:root[data-theme=dark]{%s}\n' % (ld(0), ld(1), ld(1)) + css
MT = {'.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml'}
art = {os.path.splitext(os.path.basename(f))[0]: uri(f, MT[os.path.splitext(f)[1]]) for f in sorted(glob.glob('src/art/*')) if os.path.splitext(f)[1] in MT}
js = 'const ART = ' + json.dumps(art, indent=0) + ';\n' + R('src/data.js') + R('src/core.js') + ''.join('\n/* %s */\n{\n' % os.path.basename(f) + R(f) + '\n}\n' for f in sorted(glob.glob('src/views/*.js')))
assert '</script' not in js
html = R('src/shell.html').replace('%%CSS%%', css).replace('%%JS%%', js)
os.makedirs('dist/pwa', exist_ok=True)
icon = '<link rel="icon" type="image/png" href="%s"><link rel="apple-touch-icon" href="%s">'
los = html.replace('<!--PWA-->', icon % ((uri('src/icons/icon-180.png', 'image/png'),) * 2))
open('dist/schakelschema.html', 'w', encoding='utf-8').write(los)
pwa = html.replace('<!--PWA-->', '<link rel="manifest" href="manifest.webmanifest">' + icon % ('icon-192.png', 'icon-180.png'))
open('dist/pwa/index.html', 'w', encoding='utf-8').write(pwa)
for f in glob.glob('src/icons/*.png') + ['src/manifest.webmanifest']:
    if os.path.exists(f): shutil.copy(f, 'dist/pwa/')
if os.path.exists('src/sw.js'):
    v = hashlib.sha256(pwa.encode() + R('src/sw.js').encode() + b''.join(open(f, 'rb').read() for f in sorted(glob.glob('src/icons/*.png')) + ['src/manifest.webmanifest'])).hexdigest()[:10]
    open('dist/pwa/sw.js', 'w', encoding='utf-8').write(R('src/sw.js').replace('%%VERSIE%%', v))
# zip om te hosten: inhoud op het hoogste niveau, vaste datum en rechten zodat dezelfde bron dezelfde zip geeft
with zipfile.ZipFile('dist/schakelschema-app.zip', 'w') as z:
    for f in sorted(glob.glob('dist/pwa/*')):
        i = zipfile.ZipInfo(os.path.basename(f), (2027, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.create_system = 3; i.external_attr = 0o100644 << 16
        z.writestr(i, open(f, 'rb').read(), compresslevel=9)
print('los bestand %d kB' % (os.path.getsize('dist/schakelschema.html') // 1024))
# GitHub Pages serveert de map docs/
shutil.rmtree('docs', ignore_errors=True); shutil.copytree('dist/pwa', 'docs'); open('docs/.nojekyll', 'w').close()
