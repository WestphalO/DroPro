#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte einmalig von https://nodejs.org installieren (LTS-Version), dann erneut starten."
  read -r -p "Enter zum Schließen"
  exit 1
fi
(sleep 1; open http://localhost:8080) &
node server.js
