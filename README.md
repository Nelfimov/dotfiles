# Dotfiles

## Install

```bash
make init-link
```

## Обновление Chromium-Gost

`make update` получает последний стабильный выпуск для macOS arm64, обновляет
`packages/chromium-gost/release.json`, затем обновляет входы Nix и применяет конфигурацию.
При ошибке получения метаданных пересборка не запускается. Для установки уже
закреплённой версии используйте `make apply`.

Проверка получения метаданных:

```bash
node --test scripts/update-chromium-gost.test.mjs
```

Очистка Homebrew использует `uninstall`, чтобы при переходе на Nix сохранить
профиль Chromium и данные остальных удаляемых приложений.
