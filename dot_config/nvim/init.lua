require("options")
require("keymaps")
require("commands")
require("pack")
require("treesitter")
require("lsp")
require("telescope-conf")
require("neotree")
require("runner")

vim.cmd.colorscheme "catppuccin-nvim"

require("telescope").load_extension("file_browser")

require("startup").setup({
    theme = "dashboard",
})
