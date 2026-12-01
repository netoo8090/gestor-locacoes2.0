import re, json, os
D = os.path.dirname(os.path.abspath(__file__))
reg = open(os.path.join(D, 'regras.js')).read()
m = re.search(r"module\.exports = \{(.*?)\};", reg, re.S)
names = [n.strip() for n in m.group(1).split(',') if n.strip()]
reg_body = reg[:m.start()]
regras = "const R = (function () {\n" + reg_body + "\nreturn { " + ", ".join(names) + " };\n})();"
icons = open(os.path.join(D, 'icons.json')).read()
app = open(os.path.join(D, 'app.js')).read().replace('/*ICONS*/{}', icons)
t = open(os.path.join(D, 'template.html')).read().replace('/*REGRAS*/', regras.replace('</', '<\\/')).replace('/*APP*/', app.replace('</', '<\\/'))
# R must be visible to the app IIFE: regras script defines global const R
open(os.path.join(D, '..', 'index.html'), 'w').write(t)
print(len(t), 'bytes')
