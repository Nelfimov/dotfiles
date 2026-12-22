{ config, lib, pkgs, ... }:

# The Hex OpenAI adapter runs only on the Mac Studio. The hostname is not
# known at eval time (networking.hostName is unset), so the guard checks it
# at runtime: on other hosts the command exits immediately.
#
# A user agent, not a system daemon: the daemon runs as root, and macOS then
# denies it reading ~/Documents (TCC) and hides the hex config under
# /var/root (HOME). The agent runs as the user at login.
let
  studioHostName = "Nikitas-Mac-Studio.local";
in
{
  launchd.user.agents.hex-openai = {
    command = pkgs.writeShellScript "hex-openai-start" ''
      [ "$(scutil --get HostName 2>/dev/null)" = "${studioHostName}" ] || exit 0
      exec /run/current-system/sw/bin/node \
        /Users/nelfimov/Documents/Dev/dotfiles/scripts/hex-openai.mjs
    '';
    environment = {
      # hex comes from Homebrew; node is a system package; scutil is in /usr/sbin.
      PATH = "/opt/homebrew/bin:/run/current-system/sw/bin:/usr/sbin:/usr/bin:/bin";
    };
    serviceConfig = {
      RunAtLoad = true;
      # Restart after a crash; a clean exit (including the guard on other
      # hosts) is final.
      KeepAlive = { SuccessfulExit = false; };
    };
  };
}