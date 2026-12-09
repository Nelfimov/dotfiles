#!/usr/bin/env sh

export HISTSIZE=5000
export HISTFILESIZE="$HISTSIZE"
if [ -n "$BASH_VERSION" ]; then
  export HISTCONTROL="ignoredups:erasedups"
fi

if [ -t 0 ]; then
  export GPG_TTY="$(tty)"
fi

export K9S_CONFIG_DIR="$HOME/.config/k9s/"
export KUBE_EDITOR=nvim
export EDITOR=nvim

ulimit -n 4096 2>/dev/null || true

# Aliases
if ls --color >/dev/null 2>&1; then
  alias ls='ls --color'
fi

alias obsidian='cd ~/Documents/Dev/Obsidian && nvim'
alias dotfiles='cd ~/Documents/Dev/dotfiles && nvim'

alias tf='terraform'
alias tfi='terraform init && terraform providers lock -platform=linux_amd64'
alias tfp='terraform plan'
alias tfa='terraform apply'
alias tff='terraform fmt'

alias k='kubectl'
alias kx='kubectl exec -it'
alias kg='kubectl get'
alias kge='kubectl get events --sort-by=".lastTimestamp"'
alias kl='kubectl logs --timestamps=true'

alias vdsina='ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:8888:127.0.0.1:8888 vdsina1_1'
alias pi='pi --exclude-tools subagent'
alias 'pi-proxy'='HTTPS_PROXY=http://127.0.0.1:8888 pi'

gost() {
  "/Applications/Chromium-Gost.app/Contents/MacOS/Chromium-Gost" \
    --remote-debugging-address=127.0.0.1 \
    --remote-debugging-port=9222 \
    --user-data-dir="$HOME/Library/Application Support/Gost Chromium/mcp-profile" \
    "$@" >/tmp/gost-chromium.log 2>&1 &
}

[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"

if [ -S "$HOME/Library/Containers/com.bitwarden.desktop/Data/.bitwarden-ssh-agent.sock" ]; then
  export SSH_AUTH_SOCK="$HOME/Library/Containers/com.bitwarden.desktop/Data/.bitwarden-ssh-agent.sock"
fi

[ -f "$HOME/.secrets.sh" ] && . "$HOME/.secrets.sh"
