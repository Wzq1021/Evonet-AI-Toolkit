#!/usr/bin/env python3
"""生成多页静态站点（每页自包含，可直接用浏览器打开）。

pages/*.tpl.html  页面模板（占位符：{{STYLE}} {{HEADER}} {{FOOTER}} {{COMMONJS}} {{TOOLROWS}}）
shared/           共享样式与脚本
输出：index.html（概览）、install.html、skill.html、mcp.html
"""
import re, pathlib, html
d = pathlib.Path(__file__).parent
rd = lambda p: (d / p).read_text(encoding='utf8')

logo = rd('evonet-logo-white.svg')
logo = re.sub(r'<svg ', '<svg role="img" aria-label="Evonet" ', logo, count=1)
logo = re.sub(r' width="\d+" height="\d+"', '', logo, count=1)

REPO = 'https://github.com/Wzq1021/Evonet-AI-Toolkit'
NAV = [('index.html', '概览'), ('install.html', '安装'), ('skill.html', '集成 Skill'), ('mcp.html', 'Developer MCP')]

def header(cur):
    items = ''.join('<a href="%s"%s>%s</a>' % (h, ' class="cur"' if h == cur else '', t) for h, t in NAV)
    return ('<header class="top"><div class="in">\n  <a href="index.html" aria-label="Evonet AI Toolkit">%s</a>\n  <div class="r">%s'
            '<a href="https://developer.evonetonline.com" target="_blank" rel="noopener">开发者中心</a>'
            '<a href="%s" target="_blank" rel="noopener">GitHub</a>'
            '<a class="cta" href="install.html">开始安装</a></div>\n</div></header>') % (logo, items, REPO)

FOOTER = '''<footer><div class="in">
  <div>© 2026 Evonet AI Toolkit · 事实来源：<a href="https://developer.evonetonline.com" target="_blank" rel="noopener">Evonet 开发者中心</a>（88 页，2026-12-16）</div>
  <div><a href="https://evonetglobal.com" target="_blank" rel="noopener">evonetglobal.com</a> · <a href="https://hub.evonetonline.com" target="_blank" rel="noopener">商户门户</a> · <a href="mailto:contact@evonetglobal.com">contact@evonetglobal.com</a></div>
</div></footer>
<div class="toast" id="toast" role="status"></div>'''

style = '<style>\n' + rd('shared/style.css') + '</style>'
common = rd('shared/common.js')

# MCP 工具表：以 skill 模板里的 mt 数组为唯一来源
skill_tpl = rd('pages/skill.tpl.html')
tools = re.findall(r"\['(\w+)','(\w+)',([01]),'([^']*)'\]", skill_tpl)
rows = ''.join('<tr><td>%s</td><td><code>%s</code> <span class="b %s</span></td><td>%s</td></tr>' % (
    g, n, 'w">写' if w == '1' else 'r">读', html.escape(desc)) for g, n, w, desc in tools)

PAGES = [('overview', 'index.html'), ('install', 'install.html'), ('skill', 'skill.html'), ('mcp', 'mcp.html')]
for src, out in PAGES:
    t = rd('pages/%s.tpl.html' % src)
    t = (t.replace('{{STYLE}}', style).replace('{{HEADER}}', header(out)).replace('{{FOOTER}}', FOOTER)
          .replace('{{COMMONJS}}', common).replace('{{TOOLROWS}}', rows))
    left = re.findall(r'\{\{\w+\}\}', t)
    assert not left, (out, left)
    (d / out).write_text(t, encoding='utf8')
    print('built', out, len(t), 'bytes')
print('tools in table:', len(tools))
