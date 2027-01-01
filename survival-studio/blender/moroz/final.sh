#!/bin/bash
# СТОП 2: тест движения 720×1280 (шаг 2, остальное достроит RIFE) и кадры 1080×1920
cd "$(dirname "$0")"; F=/tmp/claude-0/s/766751929080/scratchpad/h3d/fr; rm -rf $F/mz_test $F/mz_calm
NAME=mz_test ./run.sh test.py 720 7 2
NAME=mz_calm ./run.sh test.py 1080 22 114,115
EXP=.3 TAG=_f ./run.sh frames.py face 1080 20; EXP=.3 TAG=_f ./run.sh frames.py foot 1080 20
./run.sh cast_sheet.py kostya; ./run.sh cast_sheet.py moroz
