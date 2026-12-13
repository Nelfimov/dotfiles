[ -f "$HOME/.shell_common.sh" ] && source "$HOME/.shell_common.sh"

# Keep Lazygit configuration in the dotfiles repository on macOS without
# changing the configuration directory used by other applications.
export LG_CONFIG_FILE="$HOME/.config/lazygit/config.yml"

if [[ $- == *i* ]]; then
  HISTDUP=erase
  setopt appendhistory
  setopt inc_append_history
  setopt extended_history
  setopt hist_ignore_dups
  setopt hist_find_no_dups
  setopt hist_reduce_blanks

  zstyle ':completion:*' matcher-list 'm:{a-z}={A-Za-z}'
  if [[ -n "${LS_COLORS:-}" ]]; then
    zstyle ':completion:*' list-colors "${(s.:.)LS_COLORS}"
  fi
  zstyle ':fzf-tab:complete:__zoxide_z:*' fzf-preview 'ls --color $realpath'

  if command -v zoxide >/dev/null 2>&1; then
    eval "$(zoxide init zsh --cmd z)"
  fi

  # The following lines have been added by Docker Desktop to enable Docker CLI completions.
  if [ -d /Users/nelfimov/.docker/completions ]; then
    fpath=(/Users/nelfimov/.docker/completions $fpath)
  fi
  autoload -Uz compinit
  compinit -C
  # End of Docker CLI completions

  ## Git highlighting
  function parse_git_branch() {
    local branch
    branch=$(git symbolic-ref --short HEAD 2>/dev/null) || return
    echo "[$branch]"
  }
  function direnv_shell_prompt() {
    [[ -n "${DIRENV_FILE:-}" ]] && echo "%F{112}(direnv)%f "
  }
  COLOR_DEF=$'%f'
  COLOR_USR=$'%F{243}'
  COLOR_DIR=$'%F{197}'
  COLOR_GIT=$'%F{39}'
  setopt PROMPT_SUBST
  # /Git highlighting
  NEWLINE=$'\n'
  export PROMPT="%{$fg[yellow]%}%D{%f/%m} %D{%H:%M:%S} \$(direnv_shell_prompt)${COLOR_DIR}%~ ${COLOR_GIT}\$(parse_git_branch) ${COLOR_DEF}${NEWLINE}$ "

  if command -v fzf >/dev/null 2>&1; then
    source <(fzf --zsh)
  fi

  bindkey -v
  function zle-keymap-select() {
    case $KEYMAP in
      vicmd) printf '\e[2 q' ;;
      viins|main) printf '\e[6 q' ;;
    esac
  }
  function zle-line-init() { printf '\e[6 q' }
  function zle-line-finish() { printf '\e[0 q' }
  zle -N zle-keymap-select
  zle -N zle-line-init
  zle -N zle-line-finish
  bindkey -M viins '^?' backward-delete-char
  bindkey -M viins '^H' backward-delete-char
  bindkey -M vicmd '^?' backward-delete-char
  bindkey -M vicmd '^H' backward-delete-char
  bindkey -M viins "${terminfo[kdch1]}" delete-char
  bindkey -M vicmd "${terminfo[kdch1]}" delete-char
  export KEYTIMEOUT=1
fi

# PostgreSQL exec
if [ -d /opt/homebrew/opt/libpq/bin ] && [[ ":$PATH:" != *":/opt/homebrew/opt/libpq/bin:"* ]]; then
  export PATH="/opt/homebrew/opt/libpq/bin:$PATH"
fi

# Use brew curl with QUIC support
if [ -d /opt/homebrew/opt/curl/bin ]; then
  export PATH="/opt/homebrew/opt/curl/bin:$PATH"
fi

export PATH="$HOME/.local/bin:$PATH"

