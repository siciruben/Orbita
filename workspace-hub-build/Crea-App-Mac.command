#!/bin/bash
cd "$(dirname "$0")" || exit 1
pause() { echo ""; read -r -p "Premi Invio per chiudere..."; }
trap 'echo ""; echo "Qualcosa è andato storto (vedi i messaggi sopra)."; pause' ERR
set -e

echo "Creazione di Workspace Hub per Mac (Apple Silicon)..."
if [ "$(uname -m)" != "arm64" ]; then
  echo "Attenzione: questo Mac non risulta Apple Silicon. La build è per arm64 e potrebbe non avviarsi."
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js/npm non trovato. Installa Node.js da https://nodejs.org e riprova."
  pause; exit 1
fi
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "Serve Node.js 18 o successivo (trovato $(node -v))."
  pause; exit 1
fi
if [ ! -d node_modules/electron ] || [ ! -d node_modules/electron-builder ]; then
  echo "Installazione delle dipendenze..."
  npm install
fi
npm run dist:mac

echo ""
echo "Operazione completata. Apro la cartella release..."
open release
