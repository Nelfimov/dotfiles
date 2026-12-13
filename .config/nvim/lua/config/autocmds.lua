if vim.env.REX_BLOCK then
  local copy_to_client = require("vim.ui.clipboard.osc52").copy("+")
  vim.api.nvim_create_autocmd("TextYankPost", {
    group = vim.api.nvim_create_augroup("RexClipboard", { clear = true }),
    desc = "Mirror yanks to the Rex client clipboard",
    callback = function()
      local event = vim.v.event
      if event.operator == "y" then
        copy_to_client(event.regcontents, event.regtype)
      end
    end,
  })
end
