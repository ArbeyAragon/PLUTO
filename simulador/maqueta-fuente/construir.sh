#!/bin/sh
# Rehace simulador/maqueta.js (three.js incluido, un solo archivo clásico que abre sin servidor).
# Uso: sh construir.sh /ruta/a/node_modules   (necesita three y rolldown o esbuild). No hace falta para usar Pluto.
set -e
NM="${1:?Indique la carpeta node_modules con three y rolldown}"; D="$(cd "$(dirname "$0")" && pwd)"; T="$(mktemp -d)"
cp "$D/maqueta.js" "$T/"; ln -s "$NM" "$T/node_modules"
cd "$T" && "$NM/.bin/rolldown" maqueta.js --format iife --minify --file "$D/../maqueta.js" && rm -rf "$T"
