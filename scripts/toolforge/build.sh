#!/bin/bash
# Install dependencies and build the app as a Toolforge job (first install, or a manual update):
#   toolforge jobs run build --image node20 --wait \
#     --command "bash /data/project/edw/www/js/scripts/toolforge/build.sh"
set -euo pipefail
cd "$(dirname "$0")/../.."
npm ci
npm run build
