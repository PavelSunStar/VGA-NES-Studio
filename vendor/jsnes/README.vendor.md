# JSNES core 3.1.0 (vendored subset)

Source: https://github.com/bfirsh/jsnes/tree/v3.1.0

The exact upstream runtime files required by src/nes.js and its CPU, PPU, PAPU, ROM, controller and mapper modules are included without modification. The upstream LICENSE (Apache-2.0) and AUTHORS.md are retained. This directory excludes upstream test ROMs, assets, frontend, distribution and development dependencies. The local package.json is only a private ES-module marker, not the upstream manifest.

NES VGA Studio's wrapper lives separately under src/nes-preview.mjs. Studio's original code remains MIT-licensed; the JSNES source here is licensed under Apache-2.0.
