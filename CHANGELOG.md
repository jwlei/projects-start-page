# Changelog

## Unreleased

- The start page, menus, prompts, commands and settings can be translated and follow VS Code's display language. English stays the default.
- French translation, including the readme.
- Pin button on each card.
- Pinned projects can be reordered: arrows on the card, `Alt`+`Shift`+Left or Right, or type a position by clicking the card's number or pressing `N`. The order is kept and takes priority over the sort.
- Home button at the left of the status bar that opens the start page at any time. Turn it off with `statusBar.show`.
- Every card shows its number, counting on from one page to the next. Keys `1`-`9` open the cards with those numbers from any page.
- Projects open in a VS Code window are highlighted in the grid and the tree.
- Filter buttons next to the sort list: hide missing projects, or show only pinned ones (`recent.hideMissing`, `recent.pinnedOnly`). Pinned projects always stay visible, even when their folder is missing.
- `layout.marginLeft` and `layout.marginRight` set the side margins of the page.
- `layout.recentAlign` has a new value, `fill`, now the default: the cards stretch to the height of the projects folder.
- `iconBackground` sets the colour behind the card icons. White by default; `auto` uses the theme's colour as before.
- The grid shows seven rows by default. Set `grid.rows` to `auto` for the previous behaviour.
- The projects folder column is narrower, leaving more room for the cards.
- In a remote window (SSH, WSL, container) the extension now runs on your machine instead of the remote host.
- The page appears sooner at startup and no longer reloads each time it gains or loses focus.
- Fixed: the page width and height settings reported valid sizes such as `1280px` or `90%` as errors.

## 0.1.0

First release.

- Start page that opens when VS Code starts without a folder.
- Projects folder as a tree: groups expand, projects open in one click, subfolders load on demand.
- Recent projects as a grid that fills the height of the projects folder, with search, sort, pins, notes, colour tags and custom icons.
- Keyboard control: 1-9 to open, arrows to move, / to search.
- Remote, WSL and multi-root projects reopen as they were.
- Settings for the grid, page width and height (px or %), header text and new-window triggers.
