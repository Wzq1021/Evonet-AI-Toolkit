#!/usr/bin/env python3
"""把 index.template.html 里的 {{LOGO}} 换成内联的 Evonet logo，生成自包含的 index.html。"""
import re, pathlib
d = pathlib.Path(__file__).parent
logo = (d / 'evonet-logo-white.svg').read_text(encoding='utf8')
logo = re.sub(r'<svg ', '<svg role="img" aria-label="Evonet" ', logo, count=1)
logo = re.sub(r' width="\d+" height="\d+"', '', logo, count=1)
(d / 'index.html').write_text((d / 'index.template.html').read_text(encoding='utf8').replace('{{LOGO}}', logo), encoding='utf8')
print('built', (d / 'index.html').stat().st_size, 'bytes')
