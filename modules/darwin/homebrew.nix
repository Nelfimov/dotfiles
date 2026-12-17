{
  homebrew = {
    enable = true;
    brews = [
      "pack"
      "macism"
      "mas"
      "k9s"
      "neovim"
      "go"
      "tree-sitter-cli" # neovim LSP
      "nixfmt" # nix
      "watch"
      "mole"
      "libpq" # postgres
      "ruby"
      "glab"
      "mtr" # DOM.ru diagnostics
      "bitwarden-cli"
      "curl" # with QUIC
    ];
    casks = [
      "docker-desktop"
      "figma"
      "libreoffice"
      "telegram"
      "amneziavpn"
      "transmission"
      "vlc"
      "zoho-cliq"
      "adguard-vpn"
      "aerospace"
      "codex"
      "steam"
      "obsidian"
      "rubymine"
      "yandextelemost"
      "calibre"
      "entropy"
      "hex"
      "openmtp"
    ];
    onActivation = {
      cleanup = "zap";
      autoUpdate = true;
      upgrade = true;
    };
    masApps = {
      Bitwarden = 1352778147;
      Ublock-origin-lite = 6745342698;
      VimLike = 1584519802;
    };
  };
}
