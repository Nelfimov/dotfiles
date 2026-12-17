return {
  "stevearc/conform.nvim",
  opts = {
    formatters_by_ft = {
      rust = { "rustfmt", lsp_format = "fallback", default_edition = "2024" },
      liquid = {},
      rbs = { lsp_format = "prefer" },
    },
    formatters = {
      rustfmt = {
        prepend_args = { "--unstable-features" },
      },
      oxfmt = {
        args = function(self, ctx)
          local has_config = require("conform.util").root_file({
            ".oxfmtrc.json",
            ".oxfmtrc.jsonc",
            "oxfmt.config.ts",
            "oxfmt.config.mts",
          })(self, ctx) ~= nil

          if not has_config then
            return {
              "--stdin-filepath",
              "$FILENAME",
              "--config",
              "/Users/nelfimov/Documents/Dev/dotfiles/.config/nvim/config/.oxfmtrc.json",
            }
          end

          return { "--stdin-filepath", "$FILENAME" }
        end,
      },
    },
  },
}
