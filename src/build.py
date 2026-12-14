import re, json, os
D = os.path.dirname(os.path.abspath(__file__))
reg = open(os.path.join(D, 'regras.js')).read()
m = re.search(r"module\.exports = \{(.*?)\};", reg, re.S)
names = [n.strip() for n in m.group(1).split(',') if n.strip()]
reg_body = reg[:m.start()]
regras = "const R = (function () {\n" + reg_body + "\nreturn { " + ", ".join(names) + " };\n})();"
icons = open(os.path.join(D, 'icons.json')).read()
app = open(os.path.join(D, 'app.js')).read().replace('/*ICONS*/{}', icons)
t = open(os.path.join(D, 'template.html')).read().replace('/*REGRAS*/', regras.replace('</', '<\\/')).replace('/*APP*/', app.replace('</', '<\\/')).replace('/*MOV*/', open(os.path.join(D, 'movimento.js')).read().replace('</', '<\\/')).replace('/*MAPA3D*/', open(os.path.join(D, 'mapa3d.js')).read().replace('</', '<\\/'))
# R must be visible to the app IIFE: regras script defines global const R
import base64
def uri(n): return 'data:image/png;base64,' + base64.b64encode(open(os.path.join(D, 'logo', n), 'rb').read()).decode()
for k, n in [('__LOGO240__', 'logo-240.png'), ('__LOGO64__', 'logo-64.png'), ('__TOUCH180__', 'touch-180.png')]:
    t = t.replace(k, uri(n))
open(os.path.join(D, '..', 'index.html'), 'w').write(t)
print(len(t), 'bytes')
