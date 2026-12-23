#!/bin/bash
# Type-check, build and run one test script under the guard.
cd "$(dirname "$0")/.." && node_modules/.bin/tsc -p . && node scripts/build.mjs | tail -1 && scripts/guard.sh run -- node "$@"
