#!/usr/bin/env bash
# Announces <name>.local on the home network with this machine's home-network address.
# Usage: avahi-alias.sh <name>
# Stays running. Exits non-zero when there is no address yet, so systemd tries again.
set -euo pipefail

name="${1:?usage: avahi-alias.sh <name>}"

# The home network is the one that holds the default route. Tailscale and Docker interfaces
# are skipped, so their addresses are never announced.
interface=$(ip -4 route show default | awk '
  {
    for (i = 1; i < NF; i++) {
      if (!found && $i == "dev" && $(i + 1) !~ /^(tailscale|docker|br-|veth)/) {
        print $(i + 1)
        found = 1
      }
    }
  }')
if [[ -z "$interface" ]]; then
  echo "avahi-alias: no default route on a home-network interface" >&2
  exit 1
fi

# The fourth field is the address with its prefix length, such as 192.0.2.10/24.
address=$(ip -4 -o addr show dev "$interface" scope global |
  awk '!found { split($4, parts, "/"); print parts[1]; found = 1 }')
if [[ -z "$address" ]]; then
  echo "avahi-alias: no IPv4 address on $interface" >&2
  exit 1
fi

# -R: no reverse entry, because the address already has one under the machine's own name.
exec avahi-publish -a -R "$name.local" "$address"
