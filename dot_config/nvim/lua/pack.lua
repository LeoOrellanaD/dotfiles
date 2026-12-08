vim.pack.add {
    { src = "https://github.com/catppuccin/nvim" },
    { src = 'https://github.com/nvim-tree/nvim-web-devicons' },
    { src = 'https://github.com/nvim-lualine/lualine.nvim' },
    { src = 'https://github.com/nvim-mini/mini.nvim' },
    { src = 'https://github.com/rafamadriz/friendly-snippets' },
    { src = 'https://github.com/neovim/nvim-lspconfig' },
    { src = 'https://github.com/mason-org/mason.nvim' },
    { src = 'https://github.com/nvim-treesitter/nvim-treesitter',           branch = "main" },
    { src = 'https://github.com/stevearc/oil.nvim' },
    { src = 'https://github.com/max397574/startup.nvim' },
    { src = 'https://github.com/nvim-telescope/telescope-file-browser.nvim' },
}

--ColorScheme
require("catppuccin").setup({
    --  flavours : latte, frappe, macchiato, mocha
    flavour = "macchiato"
})

--- Lualine ---
require('lualine').setup({
    options = {
        theme = 'catppuccin-macchiato'
    }
})

--- Mini ---

require("mini.notify").setup({
    -- only show messages
    content = {
        format = function(notif)
            return notif.msg
        end,
    },
})

require("mini.cmdline").setup({
    autocorrect = { enable = false }
})

require("mini.surround").setup()
-- Default Keymaps
-- | `sa` | Add surrounding or Direct with 'saiw' |
-- | `sd` | Delete surrounding |
-- | `sr` | Replace surrounding |
-- | `sf` | Find surrounding (right) |
-- | `sF` | Find surrounding (left) |
-- | `sh` | Highlight surrounding |
-- | `sn` | Update n_lines |
-- | `l` / `n` | as suffix for prev/next |


MiniPick = require("mini.pick").setup()
vim.keymap.set("n", "<leader>pf", function() MiniPick.builtin.files() end, { desc = "Mini File Picker" })
vim.keymap.set("n", "<leader>ps", function() MiniPick.builtin.grep({ pattern = vim.fn.expand("<cword>") }) end,
    { desc = "Grep word/Search word" })
vim.keymap.set("n", "<leader>vh", function() MiniPick.builtin.help() end, { desc = "Mini Help" })


MiniExtra = require("mini.extra").setup()
vim.keymap.set("n", "<leader>xx", function() MiniExtra.pickers.diagnostic() end, { desc = "Mini Picker Diagnostics" })
vim.keymap.set("n", "<leader>pk", function() MiniExtra.pickers.keymaps() end, { desc = 'Search keymaps' })


require("mini.completion").setup({
    lsp_completion = {
        auto_setup = true,
    }
})

vim.keymap.set("i", "<Tab>", function()
    if vim.fn.pumvisible() == 1 then
        return "<C-n>"
    end
    if MiniSnippets.session.get() then
        return "<Cmd>lua MiniSnippets.session.jump('next')<CR>"
    end
    return "<Tab>"
end, { expr = true, desc = "Next suggestion, snippet field or indent" })

vim.keymap.set("i", "<S-Tab>", function()
    if vim.fn.pumvisible() == 1 then
        return "<C-p>"
    end
    if MiniSnippets.session.get() then
        return "<Cmd>lua MiniSnippets.session.jump('prev')<CR>"
    end
    return "<S-Tab>"
end, { expr = true, desc = "Previous suggestion or snippet field" })

vim.keymap.set("i", "<CR>", function()
    if vim.fn.pumvisible() == 1 and vim.fn.complete_info({ "selected" }).selected >= 0 then
        return "<C-y>"
    end
    return "<CR>"
end, { expr = true, desc = "Accept suggestion or new line" })

require("mini.snippets").setup({
    mappings = {
        jump_next = "",
        jump_prev = "",
    },
    snippets = {
        -- loads friendly-snippets automatically
        require("mini.snippets").gen_loader.from_lang(),
    }
})

require("mini.snippets").start_lsp_server({ match = false })

--- oil ---
require("oil").setup()
vim.keymap.set("n", "<leader>n", "<CMD>Oil<CR>", { desc = "Open parent directory" })
vim.keymap.set("n", "<leader>nn", function() require("oil").close() end, { desc = "Cerrar Oil" })
