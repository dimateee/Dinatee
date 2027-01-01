#!/usr/bin/env bash
# Установка Dinatee Clip одной командой на чистый сервер с Linux.
#   ./install.sh                 доступ только с самого сервера или через SSH-туннель
#   ./install.sh clip.site.ru    сразу на своём домене с https (домен уже направлен на сервер)
#   ./install.sh --open          доступ по IP сервера, без https
#   ./install.sh --update        обновить сервис и загрузчик видео
set -euo pipefail

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
REPO=https://github.com/dimateee/Dinatee.git
TARGET=${DINATEE_DIR:-$HOME/dinatee}

DOMAIN_ARG= OPEN= UPDATE=
for a in "$@"; do case $a in
  --open) OPEN=1 ;; --update) UPDATE=1 ;; -*) die "Не знаю параметр $a" ;;
  *.*) [[ $a =~ ^[A-Za-z0-9.-]+$ ]] || die "Домен нужен без https:// и косой черты, например clip.site.ru"; DOMAIN_ARG=$a ;;
  *) die "Домен выглядит так: clip.site.ru" ;;
esac; done

SUDO=; [ "$(id -u)" = 0 ] || SUDO=sudo
need() { command -v "$1" >/dev/null 2>&1; }

if ! need docker; then
  [ "$(uname -s)" = Linux ] || die "Поставь Docker Desktop и запусти установку ещё раз"
  say "Ставлю Docker"; curl -fsSL https://get.docker.com | $SUDO sh
fi
DOCKER=docker; docker info >/dev/null 2>&1 || DOCKER="$SUDO docker"
$DOCKER info >/dev/null 2>&1 || die "Docker установлен, но не запущен. Запусти его: sudo systemctl start docker"
$DOCKER compose version >/dev/null 2>&1 || die "Нужен Docker с командой compose. Обнови Docker"

# Запустили одной ссылкой, без скачанного проекта: берём его с GitHub
HERE=$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || pwd)
if [ ! -f "$HERE/server/worker.py" ]; then
  need git || { say "Ставлю git"; $SUDO apt-get update -qq && $SUDO apt-get install -y -qq git; }
  if [ -d "$TARGET/.git" ]; then git -C "$TARGET" pull --ff-only; else
    say "Скачиваю проект в $TARGET"; git clone --depth 1 ${DINATEE_BRANCH:+-b "$DINATEE_BRANCH"} "$REPO" "$TARGET"
  fi
  HERE=$TARGET/dinatee-clip; [ -f "$HERE/server/worker.py" ] || die "В этой ветке нет сервиса. Укажи ветку: DINATEE_BRANCH=имя"
elif [ -n "$UPDATE" ] && [ -d "$HERE/../.git" ]; then git -C "$HERE" pull --ff-only || say "Код обновить не вышло, обновляю только загрузчик видео"; fi
cd "$HERE"

[ -f .env ] || { (umask 077; cp .env.example .env); }
get() { sed -n "s/^$1=//p" .env | head -1; }
put() { local t; t=$(mktemp); if grep -q "^$1=" .env; then awk -v k="$1" -v v="$2" 'index($0, k "=") == 1 && !d { print k "=" v; d = 1; next } { print }' .env >"$t"; else cat .env >"$t"; printf '%s=%s\n' "$1" "$2" >>"$t"; fi; cat "$t" >.env; rm -f "$t"; }
[ -n "$(get PASSWORD)" ] || put PASSWORD "$(od -An -N9 -tx1 /dev/urandom | tr -d ' \n')"
if [ -n "$DOMAIN_ARG" ]; then put DOMAIN "$DOMAIN_ARG"; put PUBLIC_URL "https://$DOMAIN_ARG"; fi
[ -z "$OPEN" ] || put BIND 0.0.0.0
if [ -n "$UPDATE" ]; then YTDLP_DATE=$(date +%F); export YTDLP_DATE; fi # новая дата заставит Docker поставить свежий yt-dlp

PROFILE=(); [ -z "$(get DOMAIN)" ] || PROFILE=(--profile https)
say "Собираю и запускаю. В первый раз это несколько минут"
$DOCKER compose ${PROFILE[@]+"${PROFILE[@]}"} up -d --build

printf 'Жду ответа'; for i in $(seq 60); do
  if curl -fs -o /dev/null http://127.0.0.1:8080/; then ok=1; break; fi; printf .; sleep 2
done; echo
[ -n "${ok:-}" ] || { $DOCKER compose logs --tail 20 app; die "Сервис не ответил, журнал выше"; }

if [ -n "$(get DOMAIN)" ]; then URL=https://$(get DOMAIN); elif [ "$(get BIND)" = 0.0.0.0 ]; then URL="http://$(hostname -I 2>/dev/null | awk '{print $1}'):8080"; else URL=http://localhost:8080; fi
say "Готово: $URL"
echo "Пароль:  $(get PASSWORD)"
echo "Файлы:   $HERE/data (делай копию этой папки)"
[ "$URL" != http://localhost:8080 ] || echo "С другого компьютера: ssh -L 8080:localhost:8080 пользователь@сервер, потом открой $URL"
