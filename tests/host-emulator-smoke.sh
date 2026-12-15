#!/usr/bin/env bash
# Run only with an external source tree you have permission to build.
set -euo pipefail
if [[ $# != 1 ]]; then echo "Usage: bash tests/host-emulator-smoke.sh /path/to/emulator/include" >&2; exit 2; fi
src="$(cd "$1" && pwd)"
cd "$(dirname "$0")/.."
work="$(mktemp -d "$PWD/.host-smoke.XXXXXX")"
trap 'rm -rf "$work"' EXIT
printf '#pragma once\n#define IRAM_ATTR\n#define DRAM_ATTR\n' > "$work/esp_attr.h"
node - "$work" <<'JS'
const fs=require('fs'), A=require('./src/rom-analyzer.js'), P=require('./src/preview-demo.js');
for(const [name,b] of [['counter',A.demoRom()],['opcode',A.opcodeDemo()],['preview',P.rom()]])fs.writeFileSync(process.argv[2]+'/'+name+'.nes',b);
JS
"${CXX:-g++}" -std=c++17 -O2 -I "$work" -I "$src" tests/host-emulator-smoke.cpp "$src"/{cpu6502.cpp,cpu6502_opcodes.cpp,cartridge.cpp,ppu.cpp,apu_midi.cpp} -o "$work/run"
"$work/run" "$work"/{counter,opcode,preview}.nes
