# Dotfiles

> My development environment, managed with [Chezmoi](https://www.chezmoi.io/).

## What to install

Start with **Git** and **Chezmoi**. Then install the tools you want to use:

| Area | Tools |
| --- | --- |
| Shell & prompt | Zsh, Starship |
| Terminal & system info | Ghostty, Fastfetch |
| Git & editing | LazyGit, Neovim |
| Coding assistant | OpenCode |

**Optional extras:** JetBrainsMono Nerd Font for icons and glyphs, Oh My Zsh with `zsh-autosuggestions` and `zsh-syntax-highlighting`, and `make` if you use Neovim's Telescope native extension.

**OpenCode extras:** Codex CLI for the quota indicator, and Codebase Memory MCP for code navigation. If you use Codebase Memory, put `codebase-memory-mcp` on your `PATH` before applying the dotfiles.

Chezmoi manages the configuration files. Use each tool's official instructions to install the applications.

## Set up a new machine

**1. Clone the dotfiles**

```sh
chezmoi init https://github.com/LeoOrellanaD/dotfiles.git
```

**2. Review what will change**

```sh
chezmoi diff
```

**3. Apply the configuration**

```sh
chezmoi apply
```
