#!/bin/bash
# СТОП 2: тест движения 720×1280 двумя планами (шаг 2, остальное достроит RIFE), кадры 1080×1920, лист Мороза
cd "$(dirname "$0")"; F=/tmp/claude-0/s/766751929080/scratchpad/h3d/fr; rm -rf $F/mz_close $F/mz_wide $F/mz_calm
SHOT=close NAME=mz_close ./run.sh test.py 720 8 2
SHOT=wide NAME=mz_wide ./run.sh test.py 720 7 2
SHOT=wide NAME=mz_calm ./run.sh test.py 1080 22 113,114
EXP=.3 TAG=_f ./run.sh frames.py foot 1080 20
./run.sh cast_sheet.py moroz
