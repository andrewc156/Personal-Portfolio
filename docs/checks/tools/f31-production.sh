#!/bin/bash
# Build the public origin into a throwaway output directory. Preserve the local build.
set -euo pipefail
out="docs/checks/tools/.pw-results/f31-${F31_ATTEMPT:-1}/production"
export SITE_URL=https://andrewchincea.com
node_modules/.bin/astro build --outDir "$out"
node scripts/write-headers.mjs --dist "$out" --require-public-urls
python3 - "$out" <<'PY'
from html.parser import HTMLParser
from pathlib import Path
import sys,os,xml.etree.ElementTree as ET
class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags={}
        self.terrain=''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='link' and a.get('rel')=='canonical':
            self.tags['canonical']=a.get('href')
        if tag=='meta':
            self.tags[a.get('property') or a.get('name')]=a.get('content')
base=Path(sys.argv[1]); origin=os.environ['SITE_URL']
html=list(base.rglob('*.html'))
urls=set()
assert len(html)==11
for path in html:
    page=Metadata()
    page.feed(path.read_text())
    route='/'+str(path.relative_to(base)).replace('index.html','')
    if route=='/404.html':
        assert 'canonical' not in page.tags and 'og:url' not in page.tags
    else:
        assert page.tags['canonical']==page.tags['og:url']==origin+route
        urls.add(origin+route)
    assert page.tags['og:image']==page.tags['twitter:image']==origin+'/og/social-card.png'
assert urls=={x.text for x in ET.parse(base/'sitemap-0.xml').iterfind('.//{*}loc')}
assert 'Sitemap: '+origin+'/sitemap-index.xml' in (base/'robots.txt').read_text()
print('Public-origin metadata passed on all',len(html),'pages. Canonical pages in sitemap',len(urls))
PY
