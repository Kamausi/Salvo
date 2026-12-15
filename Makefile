# One Classic game. The development host uses the same simulation as the page.
PYTHON ?= python3
NODE ?= node
BUILD ?= server/build
OUTPUT ?= dist
export SALVO_CLASSIC_SERVER := $(abspath $(BUILD)/match_server)
export SALVO_GUEST_SERVICE ?= $(abspath $(if $(CARGO_TARGET_DIR),$(CARGO_TARGET_DIR),services/target)/debug/salvo-services)

.PHONY: all game check check-source server services online check-native check-all package serve walk
all: game online

game:
	$(PYTHON) tools/bundle.py

check:
	$(PYTHON) tools/bundle.py --check
	$(NODE) tools/check_three.mjs
	$(NODE) tools/test_sim_identity.cjs
	$(NODE) tools/test_v52_replay.cjs
	$(NODE) tools/test_pier_layout.cjs
	$(NODE) tools/studio/pier_classic_test.cjs

check-source:
	mkdir -p "$(BUILD)"
	$(CXX) -std=c++17 -DNATIVE -O2 -ffp-contract=off tools/source_layout.cpp -o "$(BUILD)/source_layout"
	$(NODE) --experimental-wasm-type-reflection tools/review_v52.mjs "$(BUILD)/source_layout"

server:
	sh server/build.sh "$(BUILD)"

services:
	cargo build --locked --manifest-path services/Cargo.toml

online: server services

check-native: online check-source
	$(NODE) server/test_match.mjs "$(SALVO_CLASSIC_SERVER)"
	$(PYTHON) services/test_guest.py

check-all: check check-native

package:
	$(PYTHON) tools/offline.py --out "$(OUTPUT)/SALVO-Classic.zip"

serve:
	$(PYTHON) -m http.server 8931 --bind 127.0.0.1

walk:
	$(PYTHON) tools/build_old_town_walk.py --out "$(OUTPUT)/SALVO-Old-Town-Walk.html"
	$(NODE) tools/test_old_town_walk.cjs . "$(OUTPUT)/SALVO-Old-Town-Walk.html"
