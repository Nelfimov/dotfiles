{ stdenvNoCC, fetchurl }:
let
  release = builtins.fromJSON (builtins.readFile ./release.json);
in
stdenvNoCC.mkDerivation {
  pname = "chromium-gost";
  inherit (release) version;

  src = fetchurl {
    inherit (release) url sha256;
  };

  sourceRoot = ".";
  dontConfigure = true;
  dontBuild = true;
  dontFixup = true; # Preserve the signed application bundle.

  installPhase = ''
    runHook preInstall
    mkdir -p "$out/Applications"
    cp -R Chromium-Gost.app "$out/Applications/"
    runHook postInstall
  '';

  meta.platforms = [ "aarch64-darwin" ];
}
