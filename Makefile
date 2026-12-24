first-time:
	curl --proto '=https' --tlsv1.2 -sSf -L https://install.determinate.systems/nix | sh -s -- install
	nix run nix-darwin/master#darwin-rebuild -- switch --flake .#mac

apply:
	sudo nvim --headless "+Lazy! restore" +qa
	sudo darwin-rebuild switch --flake .#mac
	npx skills experimental_install

update:
	@status=0; \
	node scripts/update-chromium-gost.mjs || status=1; \
	nix flake update || status=1; \
	sudo darwin-rebuild switch --flake .#mac || status=1; \
	npx skills update -gy || status=1; \
	pi update --extensions || status=1; \
	exit $$status

update-nix:
	sudo determinate-nixd upgrade

clear:
	sudo nix-env --profile /nix/var/nix/profiles/system --delete-generations +2
	sudo nix-store --gc
	mo clean

show:
	nix-store --gc --print-dead

init-link: stow reset

stow:
	stow . --adopt

reset:
	git reset --hard
