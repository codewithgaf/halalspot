# Dependency review, 2026-12-05

Added Leaflet 1.9.4 (BSD-2-Clause) and @types/leaflet 1.9.23, including @types/geojson. Leaflet is a map renderer only; no provider account, paid service, default remote tiles or geography dataset is added. License is retained under docs/licenses. See maps-and-directions-implementation.md.

The dependency audit during this work identified vulnerabilities already present in the baseline lockfile: vite-plus 1.4.0 and ws 8.22.2. The upstream [registry-version shell injection advisory](https://github.com/advisories/GHSA-p79r-mf8q-r78h) and [unverified package-manager download advisory](https://github.com/advisories/GHSA-5qr3-w62x-jmwx) identify Vite+ 1.5.1 as the first patched release. The upstream [ws automatic-pong exhaustion advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) identifies 8.23.0 as the fixed 8.x boundary.

Updated the pinned Vite+ and its matching vite-plus-core alias/override to 1.5.1, with required bundled Vitest/formatter/linter/native package updates. Updated the shared ws resolution to 8.23.1 within its existing declared range. No force/legacy-peer-deps bypass or blanket dependency upgrade was used. npm initially could not reconcile old optional peer records; only the relevant toolchain records were unlocked for resolution in a temporary directory, keeping unrelated package versions pinned. npm ci successfully installed the resulting lockfile. An initial clean full-resolution experiment was discarded because it upgraded unrelated packages.

npm ci reported zero known vulnerabilities. This is an advisory-database result, not proof that dependencies have no undiscovered issues. Final static/build/browser results are recorded in qa.md. No production dependency installation or deployment occurred.
