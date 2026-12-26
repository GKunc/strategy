#!/bin/sh
# Równoległy test balansu: tools/balance.sh [części] [gier na część]
P=${1:-3}; G=${2:-4}; D=$(mktemp -d)
i=0; while [ $i -lt "$P" ]; do npx vite-node tools/balance.ts "$G" - $((i * G)) > "$D/$i" 2>&1 & i=$((i + 1)); done
wait; cat "$D"/* | grep '^gra'
echo "Gród $(cat "$D"/* | grep -c 'wygrywa Gród') : $(cat "$D"/* | grep -c 'wygrywa Nawia') Nawia, bez rozstrzygnięcia $(cat "$D"/* | grep -c 'wygrywa nikt')"
rm -r "$D"
