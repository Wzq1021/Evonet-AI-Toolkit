#!/usr/bin/env python3
"""生成多语言静态站点（每页自包含，可直接用浏览器打开）。

pages/*.tpl.html   中文页面模板（占位符：{{STYLE}} {{HEADER}} {{FOOTER}} {{COMMONJS}} {{TOOLROWS}}）
i18n/en.py         英文翻译表：由中文模板 + 翻译表生成英文页
shared/            共享样式与脚本

输出：
  index.html install.html skill.html mcp.html          中文（默认）
  en/index.html en/install.html en/skill.html en/mcp.html   英文

英文页按翻译表逐条替换生成。翻译表里的中文原文在模板里找不到、
或英文页里还残留中文时，构建直接失败，防止两种语言内容不一致。
"""
import html
import importlib.util
import pathlib
import re
import sys

d = pathlib.Path(__file__).parent
rd = lambda p: (d / p).read_text(encoding='utf8')

REPO = 'https://github.com/Wzq1021/Evonet-AI-Toolkit'
SITE_URL = 'https://wzq1021.github.io/Evonet-AI-Toolkit/'
PAGE_FILES = [('overview', 'index.html'), ('install', 'install.html'), ('skill', 'skill.html'), ('mcp', 'mcp.html')]

logo = rd('evonet-logo-white.svg')
logo = re.sub(r'<svg ', '<svg role="img" aria-label="Evonet" ', logo, count=1)
logo = re.sub(r' width="\d+" height="\d+"', '', logo, count=1)

ZH = {
    'html_lang': 'zh-CN', 'dir': '', 'other_prefix': 'en/', 'other_code': 'en',
    'nav': {'index.html': '概览', 'install.html': '安装', 'skill.html': '集成 Skill', 'mcp.html': 'Developer MCP',
            'dev': '开发者中心', 'cta': '开始安装', 'switch': 'EN', 'switch_title': 'Switch to English', 'lang_label': '语言'},
    'footer_left': ('© 2026 Evonet AI Toolkit · 事实来源：<a href="https://developer.evonetonline.com" target="_blank" '
                    'rel="noopener">Evonet 开发者中心</a>（88 页，2026-12-16）'),
    'portal': '商户门户',
    'rw': ('写', '读'),
}


def load_en():
    spec = importlib.util.spec_from_file_location('en', d / 'i18n' / 'en.py')
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return {
        'html_lang': m.HTML_LANG, 'dir': 'en/', 'other_prefix': '../', 'other_code': 'zh-CN',
        'nav': m.NAV, 'footer_left': m.FOOTER_LEFT, 'portal': m.FOOTER_PORTAL, 'rw': ('write', 'read'),
        'common': m.COMMON, 'pages': m.PAGES,
    }


def header(cur, L):
    n = L['nav']
    items = ''.join('<a href="%s"%s>%s</a>' % (h, ' class="cur"' if h == cur else '', n[h])
                    for h in ('index.html', 'install.html', 'skill.html', 'mcp.html'))
    switch = ('<a class="lang" href="%s%s" hreflang="%s" lang="%s" data-lang="%s" title="%s" aria-label="%s: %s">%s</a>'
              % (L['other_prefix'], cur, L['other_code'], L['other_code'], L['other_code'],
                 n['switch_title'], n['lang_label'], n['switch'], n['switch']))
    return ('<header class="top"><div class="in">\n  <a href="index.html" aria-label="Evonet AI Toolkit">%s</a>\n  <div class="r">%s'
            '<a href="https://developer.evonetonline.com" target="_blank" rel="noopener">%s</a>'
            '<a href="%s" target="_blank" rel="noopener">GitHub</a>%s'
            '<a class="cta" href="install.html">%s</a></div>\n</div></header>') % (
        logo, items, n['dev'], REPO, switch, n['cta'])


def footer(L):
    return ('<footer><div class="in">\n  <div>%s</div>\n'
            '  <div><a href="https://evonetglobal.com" target="_blank" rel="noopener">evonetglobal.com</a> · '
            '<a href="https://hub.evonetonline.com" target="_blank" rel="noopener">%s</a> · '
            '<a href="mailto:contact@evonetglobal.com">contact@evonetglobal.com</a></div>\n'
            '</div></footer>\n<div class="toast" id="toast" role="status"></div>') % (L['footer_left'], L['portal'])


# 语言偏好：点切换链接时记住选择；中文页首次访问时，若浏览器语言里没有中文且没有记录过偏好，跳到英文页。
LANG_PREF_JS = ('<script>(function(){try{var k="evonet-lang";'
                'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[data-lang]");'
                'if(a)localStorage.setItem(k,a.getAttribute("data-lang"))});%s}catch(e){}})();</script>')
ZH_AUTO = ('if(!localStorage.getItem(k)){var ls=navigator.languages||[navigator.language||""];'
           'var zh=ls.some(function(l){return /^zh/i.test(l)});'
           'if(!zh){localStorage.setItem(k,"en");location.replace("en/"+(location.pathname.split("/").pop()||"index.html")+location.hash)}}')


def alternates(page):
    return ('<link rel="alternate" hreflang="zh-CN" href="%s%s" />\n'
            '<link rel="alternate" hreflang="en" href="%sen/%s" />\n'
            '<link rel="alternate" hreflang="x-default" href="%s%s" />') % (SITE_URL, page, SITE_URL, page, SITE_URL, page)


def tool_rows(skill_html, rw):
    tools = re.findall(r"\['(\w+)','(\w+)',([01]),'([^']*)'\]", skill_html)
    rows = ''.join('<tr><td>%s</td><td><code>%s</code> <span class="b %s">%s</span></td><td>%s</td></tr>' % (
        g, n, 'w' if w == '1' else 'r', rw[0] if w == '1' else rw[1], html.escape(desc)) for g, n, w, desc in tools)
    return rows, len(tools)


CJK = re.compile(r'[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]')


def strip_comments(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    return re.sub(r'<!--.*?-->', '', s, flags=re.S)


def translate(src, pairs, used, name):
    # 长的先替换，避免短串先吃掉长串的一部分
    for zh, en in sorted(pairs, key=lambda p: -len(p[0])):
        if zh in src:
            src = src.replace(zh, en)
            used.add(zh)
    return src


def render(tpl, page, L, style, common, rows):
    return (tpl.replace('{{STYLE}}', style).replace('{{HEADER}}', header(page, L)).replace('{{FOOTER}}', footer(L))
            .replace('{{COMMONJS}}', common).replace('{{TOOLROWS}}', rows))


def main():
    style = '<style>\n' + rd('shared/style.css') + '</style>'
    common = rd('shared/common.js')
    en = load_en()
    errors = []
    (d / 'en').mkdir(exist_ok=True)
    common_used = set()

    # 先准备两种语言的模板文本
    tpls = {'zh': {}, 'en': {}}
    for name, _ in PAGE_FILES:
        zh_tpl = rd('pages/%s.tpl.html' % name)
        tpls['zh'][name] = zh_tpl
        pairs = en['pages'].get(name, [])
        used = set()
        en_tpl = translate(zh_tpl, pairs, used, name)
        en_tpl = translate(en_tpl, en['common'], common_used, name)
        missing = [zh for zh, _ in pairs if zh not in used]
        for m in missing:
            errors.append('[en/%s] 翻译表里的中文原文在模板中找不到（中文页改过？）：%s' % (name, m[:80]))
        tpls['en'][name] = en_tpl

    for lang, L in (('zh', ZH), ('en', en)):
        rows, n_tools = tool_rows(tpls[lang]['skill'], L['rw'])
        if n_tools != 19:
            errors.append('[%s] MCP 工具表应为 19 行，实际 %d' % (lang, n_tools))
        common_l = translate(common, en['common'], common_used, 'common') if lang == 'en' else common
        pref = LANG_PREF_JS % (ZH_AUTO if lang == 'zh' else '')
        style_l = style + '\n' + pref
        for name, page in PAGE_FILES:
            out = render(tpls[lang][name], page, L, style_l, common_l, rows)
            out = out.replace('</head>', alternates(page) + '\n</head>', 1)
            left = re.findall(r'\{\{\w+\}\}', out)
            if left:
                errors.append('[%s/%s] 未替换的占位符：%s' % (lang, page, left))
            if lang == 'en':
                body = strip_comments(out)
                # 允许的中文：语言切换链接本身（"中文"/"切换到中文"）
                body = body.replace(L['nav']['switch_title'], '').replace(L['nav']['switch'], '')
                for m in CJK.finditer(body):
                    ctx = body[max(0, m.start() - 40):m.end() + 40].replace('\n', ' ')
                    errors.append('[en/%s] 残留中文：…%s…' % (page, ctx))
                    break
            (d / L['dir'] / page if L['dir'] else d / page).write_text(out, encoding='utf8')
            print('built', (L['dir'] + page), len(out), 'bytes')
        print('tools in table (%s):' % lang, n_tools)

    unused_common = [zh for zh, _ in en['common'] if zh not in common_used]
    for u in unused_common:
        errors.append('[en] 通用翻译未被使用：%s' % u)
    if errors:
        print('\nBUILD FAILED:', file=sys.stderr)
        for e in errors:
            print('  ' + e, file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
