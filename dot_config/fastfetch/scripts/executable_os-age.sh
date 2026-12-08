#!/usr/bin/env bash
# Días desde la instalación del sistema (birth time de /)
birth=$(stat -c %W /)
now=$(date +%s)
echo "$(( (now - birth) / 86400 )) days"
