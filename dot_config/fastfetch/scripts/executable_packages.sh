#!/usr/bin/env bash
# Conteo de paquetes por gestor, separados por " · ". Omite gestores ausentes o en 0.
out=()
add() { [ "$2" -gt 0 ] 2>/dev/null && out+=("$2 $1"); }

command -v rpm >/dev/null && add rpm "$(rpm -qa 2>/dev/null | wc -l)"
command -v flatpak >/dev/null && add flatpak "$(flatpak list --app 2>/dev/null | wc -l)"
command -v snap >/dev/null && add snap "$(snap list 2>/dev/null | tail -n +2 | wc -l)"
command -v brew >/dev/null && add brew "$(brew list --formula 2>/dev/null | wc -l)"
add appimage "$(find "$HOME/Applications" "$HOME/.local/bin" -maxdepth 2 -iname '*.AppImage' 2>/dev/null | wc -l)"

s=""
for x in "${out[@]}"; do
    s="${s:+$s · }$x"
done
echo "$s"
