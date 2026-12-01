#!/bin/sh
# Local testing only: PHP's mail() hands each message to this script instead of sending it.
# It is saved as <NOVA_MAIL_DIR>/<time>.eml — double-click it to open it in Mail.
# (npm run dev → .dev/admin-data/mail; the Apache preview has its own catcher, see preview-apache.mjs)
d="${NOVA_MAIL_DIR:-/tmp/nova-mail}"
mkdir -p "$d"
f="$d/$(date +%Y%m%d-%H%M%S)-$$.eml"
echo "X-Sendmail-Args: $*" > "$f"
cat >> "$f"
