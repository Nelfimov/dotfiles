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
      "macmon"
    ];
    # Check the target Mac at activation, not the machine evaluating the flake.
    # Same runtime hostname guard as the hex-openai agent: oMLX only on the
    # Mac Studio.
    extraConfig = ''
      host_name = `/usr/sbin/scutil --get HostName 2>/dev/null`.strip
      if host_name == "Nikitas-Mac-Studio.local"
        brew "jundot/omlx/omlx", args: ["with-custom-kernel"], trusted: true
      end
    '';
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
      "omniwm"
    ];
    onActivation = {
      cleanup = "zap";
      autoUpdate = true;
      upgrade = true;
    };
    masApps = {
      Xcode = 497799835;
      Bitwarden = 1352778147;
      Ublock-origin-lite = 6745342698;
      VimLike = 1584519802;
    };
  };
}
