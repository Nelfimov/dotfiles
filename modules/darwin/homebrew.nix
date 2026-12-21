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
    # Check the target Mac at activation, not the machine evaluating the flake.
    extraConfig = ''
      memory_bytes = `/usr/sbin/sysctl -n hw.memsize`
      raise "Cannot determine installed RAM" unless $?.success?

      if Integer(memory_bytes, 10) > 20 * 1024**3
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
