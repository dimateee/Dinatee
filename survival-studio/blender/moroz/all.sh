#!/bin/bash
# all.sh <приставка> <ширина> <spp> <шаг> [планы…] — рендер планов в 3 процесса; готовые кадры пропускаются, можно перезапускать
cd "$(dirname "$0")"; export OUT=$1; W=$2; SP=$3; ST=$4; shift 4
[ $# -eq 0 ] && set -- s24 s19 s12 s18 s04 s11 s22 s23 s17 s16 s05 s20 s21 s01 s06 s13 s08 s26 s09 s10 s02 s03 s07 s14 s15
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "./run.sh shots.py {} $W $SP $ST 2>&1 | grep 'рендер\|QA\|Err\|Trace'"
