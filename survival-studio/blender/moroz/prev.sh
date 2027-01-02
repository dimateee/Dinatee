#!/bin/bash
# prev.sh s01 s02 … — быстрые пробы 270 px: первый, средний и последний кадры, по 3 процесса
cd "$(dirname "$0")"; export OUT=pv_ PC=${PC:-4,50,100}; F=/tmp/claude-0/s/766751929080/scratchpad/h3d/fr
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "rm -rf $F/pv_{}; timeout 170 ./run.sh shots.py {} ${PW:-270} ${SPP:-5} 2 2>&1 | grep -v 'MH \|волос'"
