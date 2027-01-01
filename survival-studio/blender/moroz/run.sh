#!/bin/bash
# run.sh <скрипт.py> аргументы — запуск в Blender 5.2 (модуль bpy), лишние сообщения скрыты
/tmp/claude-0/s/766751929080/scratchpad/h3d/bvenv/bin/python -I "$(dirname "$0")/$1" "${@:2}" 2>&1 | grep -v -E "CUEW|Saved:|^$"
