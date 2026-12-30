#!/bin/bash
# render_q.sh <файл-очередь>: строки «план шаг»; шаг 2 — каждый второй кадр (остальные достроит RIFE)
S=/tmp/claude-0/s/766751929080/scratchpad/h3d; H=$(cd $(dirname $0); pwd); Q=$1; touch $Q.done
while :; do
  L=$(grep -vxFf $Q.done $Q | head -1); [ -z "$L" ] && { [ -f $Q.stop ] && break; sleep 5; continue; }
  set -- $L; t=$(date +%s); SPP=${3:-5} $S/bvenv/bin/python -I $H/shots.py $1 full 1 999 $2 2>&1 | grep -E "Error|line [0-9]+|QA" | grep -v CUEW; echo "$L" >> $Q.done; echo "$(date +%H:%M) $1 шаг $2: $(ls $S/fr/$1 | wc -l) кадров за $(( $(date +%s)-t )) с"
done
