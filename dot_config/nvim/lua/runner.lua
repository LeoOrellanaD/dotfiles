vim.keymap.set('n', '<F5>', function()
  if vim.bo.filetype == 'c' then
    vim.cmd('write') 
    local fname = vim.fn.expand('%')
    local outname = vim.fn.expand('%:r')
    vim.cmd(string.format('split | term gcc %s -o %s && ./%s', fname, outname, outname))
  end
end, { desc = 'Compilar y ejecutar archivo C' })
