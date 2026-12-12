#!/bin/bash
# Run an npm script as a Toolforge job, from the app folder, logging to data/fetch.log.
# A job's --command is not run through a shell, so use this wrapper instead of "cd … && …":
#   toolforge jobs run fetch --image node20 --mem 2Gi \
#     --command "bash /data/project/edw/www/js/scripts/toolforge/npm.sh fetch-countries"
# Extra arguments go to npm: npm.sh refresh-country -- Q159
set -euo pipefail
cd "$(dirname "$0")/../.."
export WIKIDATA_CONTACT="${WIKIDATA_CONTACT:-https://edw.toolforge.org}"
mkdir -p data
{
  echo "=== $(date -u +%Y-%m-%dT%H:%M:%SZ) npm run $*"
  npm run "$@"
} >> data/fetch.log 2>&1
