#!/usr/bin/env bash
set -euo pipefail
npm i -g --prefix /tmp/pnpm pnpm@12.15.0
export PATH=/tmp/pnpm/bin:$PATH
node apps/desktop/scripts/build-webapp.mjs
cp preview/preview-mock.js apps/desktop/dist-webapp/preview-mock.js
sed -i 's|</head>|<script src="/preview-mock.js"></script></head>|' apps/desktop/dist-webapp/index.html
