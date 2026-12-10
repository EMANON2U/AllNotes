#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
rm -rf dist
mkdir -p dist
cp index.html 404.html favicon.svg manifest.webmanifest privacidade.html termos.html dados.exemplo.js _headers dist/
cp -r css js fonts assets dist/
rm -f dist/dados.local.js
echo "dist pronto: $(find dist -type f | wc -l) arquivos"
