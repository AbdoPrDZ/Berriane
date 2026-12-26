#!/bin/sh
# Saves the database once a day, and keeps the last 14 copies. They hold personal data, so nobody else may read them.
set -u
umask 077
cd /backups

while true; do
  file="berriane-$(date +%F).dump"
  # At the very first start the server has not made its tables yet, and an empty copy is of no use.
  until psql -Atqc "select 1 from people limit 1" >/dev/null 2>&1; do
    echo "waiting for the tables"
    sleep 10
  done
  if [ ! -f "$file" ]; then
    # Under another name until it is complete, so half a copy never counts.
    if pg_dump --format=custom --file="$file.part" && mv "$file.part" "$file"; then
      echo "saved $file"
      # The names hold the date, so the oldest ones come first. Old ones only go after a new one is there.
      ls -1 berriane-*.dump | head -n -14 | xargs -r rm --
    else
      echo "the database could not be saved, the next try is in an hour" >&2
      rm -f "$file.part"
    fi
  fi
  # In the background, so the container stops at once when it is told to.
  sleep 3600 &
  trap 'exit 0' TERM INT
  wait $!
done
