# Projects Start Page

[Version française](readme.fr.md)

**A start page for VS Code that shows your whole projects folder next to your recent projects.**

VS Code's own welcome page lists a handful of recent folders. The start page opens when VS Code starts without a folder and gives you everything at once: your projects folder as a tree, and your recent projects as a searchable grid you can pin, tag and annotate.

**Out of the box**

![Projects Start Page out of the box: the projects folder tree on the left, recent projects in a grid on the right](images/screenshot-plain.png)

**With pins, notes, colour tags and icons**

![Projects Start Page with pinned projects, notes, colour tags and custom icons](images/screenshot-customised.png)

## Features

- **Your projects folder as a tree.** Open anything in it, not only what you opened recently. Groups (folders that only hold other folders) expand; projects open with one click.
- **Recent projects in a grid.** By default the rows fill the height of the projects folder before a new page starts; you can also set a fixed number of columns and rows.
- **Search** by name, location, note or remote host, across every recent project.
- **Sort** by recently opened, name or location.
- **Pin** projects to the top. Pins stay even after VS Code drops a project from its recent list.
- **Notes and colour tags** on each project, shown on the card and included in search.
- **Custom icons**: an emoji, short text, or an image. Without one, it uses `icon.png`, `logo.svg`, `favicon.ico` and similar files it finds in the project.
- **Remote and multi-root projects** (SSH, WSL, Dev Containers, Codespaces, `.code-workspace` files) reopen exactly as they were.
- **New Project** creates a folder in your projects folder and opens it.
- **Keyboard first**: open any card with `1`-`9`, move with the arrows, search with `/`.

Pins, notes, colours and the sort order follow you between machines with Settings Sync.

## Getting started

1. Install Projects Start Page.
2. Set `projectsStartPage.projectsRoot` to the folder that holds your projects (for example `C:\Projects` or `~/code`). If it is empty, it uses VS Code's `files.dialog.defaultPath`, then your home folder.
3. Open a new window. The start page appears whenever VS Code starts without a folder. You can also run **Projects Start Page: Show Start Page** from the Command Palette.

On first run, the extension sets `workbench.startupEditor` to `none` so VS Code's own welcome page does not open as well.

## Using it

### Projects folder (left)

- Click a **project** to open it. If it has subfolders, its arrow expands it so you can open a subfolder directly.
- Click a **group** to expand it; double-click opens the group folder itself.
- Type in the filter box to narrow the tree. `Enter` opens the first match.

A folder counts as a project when it contains files or a `.git`/`.vscode` folder. A folder that holds only other folders is a group.

### Recent projects (right)

| Key | Action |
|---|---|
| Arrows, Home, End, PgUp, PgDn | Move between cards and pages |
| `1`-`9` | Open the project in that slot |
| `Shift`+`1`-`9` | Open it in a new window |
| `Enter` | Open the focused project (`Ctrl`+`Enter`: new window) |
| `P` | Pin or unpin |
| `T` | Edit note and colour |
| `Delete` | Remove a missing project from recents |
| `/` | Search |

Right-click any project for the same actions, plus **Reveal in File Explorer**, **Set Icon...** and **Remove from Recents**. Middle-click or `Ctrl`+click opens a project in a new window.

The gear in the top right corner opens the settings and the feedback links.

## Settings

| Setting | Default | Description |
|---|---|---|
| `projectsStartPage.projectsRoot` | `""` | Folder shown in the left column. Empty uses `files.dialog.defaultPath`, then your home folder. |
| `projectsStartPage.grid.columns` | `3` | Columns in the recent projects grid. |
| `projectsStartPage.grid.rows` | `"auto"` | Rows in the grid: `auto` fills the height of the projects folder, or a fixed number from 1 to 12. |
| `projectsStartPage.layout.maxWidth` | `"1280px"` | Maximum page width: pixels (`1280px`) or percent of the window (`90%`). |
| `projectsStartPage.layout.maxHeight` | `"720px"` | Maximum height of the projects folder: pixels or percent of the window (`80%`). Below that it fills the free height of the window. |
| `projectsStartPage.layout.recentAlign` | `"center"` | Where a shorter Recent Projects column sits beside the projects folder: `top`, `center` or `bottom`. |
| `projectsStartPage.header.show` | `true` | Show the heading and subheading. |
| `projectsStartPage.header.title` | `"Welcome to VS Code"` | Heading text. Empty hides it. |
| `projectsStartPage.header.subtitle` | `"Pick up a recent project, or find one in ${projectsRoot}"` | Subheading text. `${projectsRoot}` becomes your projects folder. Empty hides it. |
| `projectsStartPage.newWindowTriggers` | `["modifierClick", "middleClick"]` | Ways to open in a new window: `button`, `modifierClick` (Ctrl/Cmd+click), `middleClick`. |
| `projectsStartPage.projectIcons` | `{}` | Icon per folder path: an emoji, short text, or image path. Easiest to set by right-clicking a project. |

## Feedback and contributing

Found a bug or have an idea? [Open an issue](https://github.com/jwlei/projects-start-page/issues). Pull requests are welcome: see [the repository](https://github.com/jwlei/projects-start-page).

You can also click the gear on the start page, or run **Projects Start Page: Report an Issue or Suggest a Feature**.

To build it yourself:

```sh
npm install
npm test        # compiles and runs the unit tests
```

Then press `F5` in VS Code to start an Extension Development Host.

## Credits

Based on [Custom Welcome Page](https://github.com/SublimeAli/visualstudiocode-welcome-page) by Ali Madjaji (MIT).

## License

[MIT](LICENSE.txt)
