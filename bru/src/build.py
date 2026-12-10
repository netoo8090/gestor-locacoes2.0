"""Gera bru/index.html e os ícones a partir de src/.

Uso: python3 bru/src/build.py
Os ícones só são refeitos se o cairosvg estiver instalado (pip install cairosvg).
"""
import os

D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, '..')
logo = open(os.path.join(D, 'logo-path.txt')).read().strip()

t = open(os.path.join(D, 'template.html')).read().replace('{{LOGO}}', logo)
open(os.path.join(OUT, 'index.html'), 'w').write(t)
print('index.html:', len(t), 'bytes')

try:
    import cairosvg
except ImportError:
    cairosvg = None
    print('cairosvg não instalado: ícones mantidos como estão')

if cairosvg:
    def icone(tam, nome, folga):
        lado = 565 * (1 + 2 * folga)
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lado:.0f} {lado:.0f}">'
               f'<rect width="100%" height="100%" fill="#F5E6E0"/>'
               f'<g transform="translate({565 * folga:.0f},{(lado - 470) / 2:.0f})">'
               f'<path fill="#6A1626" fill-rule="evenodd" d="{logo}"/></g></svg>')
        cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(OUT, nome),
                         output_width=tam, output_height=tam)
    icone(180, 'apple-touch-icon.png', 0.17)
    icone(192, 'icone-192.png', 0.17)
    icone(512, 'icone-512.png', 0.17)
    icone(512, 'icone-512-mask.png', 0.32)  # Android recorta em círculo: precisa de mais folga
    print('ícones gerados')
