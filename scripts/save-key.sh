#!/bin/bash
# Asks for the Sarvam key without showing it, and saves it to .dev.vars (ignored by Git).
cd "$(dirname "$0")/.." || exit 1
read -r -s -p "Paste your Sarvam key, then press Return: " key
echo
key="$(printf '%s' "$key" | tr -d '[:space:]')"
# Nothing shows while pasting, so it is easy to paste more than once. Keep one copy.
for n in 2 3 4 5; do
  one="${key:0:$((${#key} / n))}"
  again=""; for ((i = 0; i < n; i++)); do again+="$one"; done
  if [ -n "$one" ] && [ "$again" = "$key" ]; then key="$one"; break; fi
done
if [ "${#key}" -lt 16 ]; then
  echo "That doesn't look like a full key. Nothing was saved."
  exit 1
fi
(umask 077; printf 'SARVAM_API_KEY=%s\n' "$key" > .dev.vars)
echo "Saved. You can go back to the chat."
