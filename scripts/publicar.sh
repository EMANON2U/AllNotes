#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "há mudanças sem commit" >&2; exit 1; }
csp_header=$(tr -d '\r' < _headers | sed -n -E "s/^ *Content-Security-Policy: *(.*)$/\1/p")
[ -n "$csp_header" ] || { echo "_headers não tem Content-Security-Policy" >&2; exit 1; }
csp_meta=$(sed -n -E 's/.*<meta http-equiv="Content-Security-Policy" content="([^"]*)">.*/\1/p' index.html)
[ "$csp_header" = "$csp_meta; frame-ancestors 'none'" ] || { echo "a CSP do index.html é diferente da CSP do _headers" >&2; exit 1; }
rm -rf dist
mkdir -p dist
cp index.html 404.html favicon.svg manifest.webmanifest privacidade.html termos.html dados.exemplo.js _headers sw.js sitemap.xml llms.txt dist/
cp -r css js fonts assets dist/
rm -f dist/dados.local.js
v=$(git rev-parse --short HEAD)
sed -i -E "s#((src|href)=\"/?(js|css)/[^\"?]+\.(js|css))\"#\1?v=$v\"#g" dist/*.html
sed -i -E "s#(src=\"js/[^\"?]+\.js)\"#\1?v=$v\"#g" dist/js/conta.js
sed -i '/<meta http-equiv="Content-Security-Policy"/d' dist/index.html
echo "dist pronto: $(find dist -type f | wc -l) arquivos, versão $v"
