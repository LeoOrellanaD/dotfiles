vim.g.mapleader = " "

--- Disable Arrow Keys ---
vim.keymap.set({ "n", "i", "v" }, "<Up>", "<Nop>")
vim.keymap.set({ "n", "i", "v" }, "<Down>", "<Nop>")
vim.keymap.set({ "n", "i", "v" }, "<Left>", "<Nop>")
vim.keymap.set({ "n", "i", "v" }, "<Right>", "<Nop>")

--- Change default undo ---
vim.keymap.set("n", "u", "<Nop>")
vim.keymap.set("n", "<leader>u", "u", { desc = "Undo" })

--- Save and Exit ---
vim.keymap.set('n', '<leader>s', ':write<CR>', {desc = "Save"})
vim.keymap.set('n', '<leader>q', ':quit<CR>', {desc = "Easy Exit"})

--- Format ---
vim.keymap.set('n', '<leader>f', vim.lsp.buf.format, {desc = "Format Code"})

vim.keymap.set("x", "p", [["_dP]], { desc = "Paste over selection without losing yanked text" })

vim.keymap.set({ "n", "v" }, "<leader>d", [["_d]], { desc = "Delete without yanking" })

vim.keymap.set("i", "<C-c>", "<Esc>")
vim.keymap.set("n", "<C-c>", ":nohl<CR>", { desc = "Clear search highlighting", silent = true })

vim.keymap.set("v", "J", ":m '>+1<CR>gv=gv", { desc = "moves lines down in visual selection" })
vim.keymap.set("v", "K", ":m '<-2<CR>gv=gv", { desc = "moves lines up in visual selection" })

vim.keymap.set("n", "<C-d>", "<C-d>zz", { desc = "Move down with cursor centered" })
vim.keymap.set("n", "<C-u>", "<C-u>zz", { desc = "Move up with cursor centered" })

vim.keymap.set("n", "n", "nzzzv", { desc = "Next search result cursor centered" })
vim.keymap.set("n", "N", "Nzzzv",{ desc = "Previous search result cursor centered" })

vim.keymap.set("n", "<leader>r", [[:%s/\<<C-r><C-w>\>/<C-r><C-w>/gI<Left><Left><Left>]], { desc = "Replace word cursor is on globally" })
