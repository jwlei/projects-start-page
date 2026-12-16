import * as vscode from 'vscode';
import * as fs from 'fs';
import { getRecentEntries } from './recentProjects';
import { FolderNode, isInside, listSubfolders, scanProjectsRoot } from './projectTree';
import { buildIconLookup, pathKey, ResolvedIcon, resolveIcon } from './projectIcons';
import { getConfiguredIcons, getGridSize, getHeaderSettings, getIconColors, getLayoutSettings, getNewWindowTriggers, getProjectsRoot, getRecentFilters, RecentFilters, updateRecentFilter } from './settings';
import { ProjectActions, ProjectContext } from './commands';
import { ProjectStore, SortMode } from './projectStore';
import { OpenWindows, uriKey } from './openWindows';
import { buildProjectViews, ProjectView } from './projectViews';
import { showSettingsMenu } from './settingsMenu';

/** Scripts load in this order; welcome.js sets up what the others share. */
const SCRIPTS = ['recentList.js', 'welcome.js', 'recents.js', 'folderTree.js'];

export class WelcomePanel {
    public static currentPanel: WelcomePanel | undefined;
    public static readonly viewType = 'projectsStartPage';

    private readonly _disposables: vscode.Disposable[] = [];

    public static createOrShow(extensionUri: vscode.Uri, store: ProjectStore, actions: ProjectActions, openWindows: OpenWindows) {
        const column = vscode.window.activeTextEditor?.viewColumn;
        if (WelcomePanel.currentPanel) {
            WelcomePanel.currentPanel._panel.reveal(column);
            return;
        }
        const panel = vscode.window.createWebviewPanel(
            WelcomePanel.viewType,
            vscode.l10n.t('Start Page'),
            column || vscode.ViewColumn.One,
            { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media')] }
        );
        WelcomePanel.currentPanel = new WelcomePanel(panel, extensionUri, store, actions, openWindows);
    }

    private constructor(
        private readonly _panel: vscode.WebviewPanel,
        private readonly _extensionUri: vscode.Uri,
        private readonly _store: ProjectStore,
        private readonly _actions: ProjectActions,
        private readonly _openWindows: OpenWindows
    ) {
        this.refresh();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // A hidden webview is torn down anyway, so re-render with fresh data when it comes back.
        // The page restores search, page, focus, expanded groups and scroll from its saved state.
        // The event also fires on plain focus changes, which need no reload.
        let wasVisible = this._panel.visible;
        this._panel.onDidChangeViewState(e => {
            const visible = e.webviewPanel.visible;
            if (visible && !wasVisible) {
                this.refresh();
            }
            wasVisible = visible;
        }, null, this._disposables);

        this._panel.webview.onDidReceiveMessage(message => this._onMessage(message), null, this._disposables);
    }

    private async _onMessage(message: { command: string; ctx?: ProjectContext; newWindow?: boolean; sort?: SortMode; filter?: keyof RecentFilters; on?: boolean; path?: string; uris?: string[] }) {
        const ctx = message.ctx ?? {};
        switch (message.command) {
            case 'listFolder': return message.path && this._sendSubfolders(message.path);
            case 'open': return this._actions.open(ctx, message.newWindow === true);
            case 'togglePin': return this._actions.togglePin(ctx);
            case 'reorderPins': {
                try {
                    if (!Array.isArray(message.uris) || !message.uris.every(uri => typeof uri === 'string')) {
                        throw new Error('Invalid pinned project order');
                    }
                    await this._store.reorderPins(message.uris, ctx.projectUri && ctx.projectKind
                        ? { uri: ctx.projectUri, kind: ctx.projectKind } : undefined);
                } catch (error) {
                    void vscode.window.showErrorMessage(vscode.l10n.t('Could not reorder pinned projects: {0}', String(error)));
                } finally {
                    await this.sendProjects(true);
                }
                return;
            }
            case 'editNote': return this._actions.editNoteAndColor(ctx);
            case 'remove': return this._actions.remove(ctx);
            case 'setSort': return message.sort && this._actions.setSort(message.sort);
            case 'setFilter': return message.filter && updateRecentFilter(message.filter, message.on === true);
            case 'newProject': return this._actions.createNewProject();
            case 'newFile': return vscode.commands.executeCommand('workbench.action.files.newUntitledFile');
            case 'openFolder': return vscode.commands.executeCommand('workbench.action.files.openFolder');
            case 'cloneRepo': return vscode.commands.executeCommand('git.clone');
            case 'openSettings': return showSettingsMenu();
        }
    }

    public dispose() {
        WelcomePanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            this._disposables.pop()?.dispose();
        }
    }

    /** Full re-render: recent projects and the folder tree. */
    public async refresh() {
        const openKeys = this._openWindows.openKeys();
        this._panel.webview.html = this._getHtml(await this._buildProjects(openKeys), openKeys);
    }

    /** Recent projects only, without reloading the page, so focus and search stay put. */
    public async sendProjects(reorderComplete = false) {
        const openKeys = this._openWindows.openKeys();
        const projects = await this._buildProjects(openKeys);
        await this._panel.webview.postMessage({ type: 'projects', projects, openKeys: [...openKeys], filters: getRecentFilters(), reorderComplete });
    }

    /** Children of an expanded project or subfolder, rendered with the same markup as the tree. */
    private async _sendSubfolders(folderPath: string) {
        // The page only asks for folders it shows, but never list anything outside the root
        const html = isInside(getProjectsRoot(), folderPath)
            ? treeRenderer(buildIconLookup(getConfiguredIcons()))(listSubfolders(folderPath))
            : '';
        await this._panel.webview.postMessage({ type: 'folder', path: folderPath, html });
    }

    private async _buildProjects(openKeys: Set<string>): Promise<ProjectView[]> {
        const icons = buildIconLookup(getConfiguredIcons());
        return buildProjectViews(await getRecentEntries(), this._store.all(), icons, openKeys);
    }

    private _getHtml(projects: ProjectView[], openKeys: Set<string>): string {
        const webview = this._panel.webview;
        const media = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', file));
        const nonce = getNonce();

        const root = getProjectsRoot();
        const rootExists = fs.existsSync(root);
        const tree = rootExists ? scanProjectsRoot(root) : [];
        const renderTree = treeRenderer(buildIconLookup(getConfiguredIcons()));

        const folderBody = !rootExists
            ? `<p class="folder-message">${escapeHtml(vscode.l10n.t('{0} does not exist. Set projectsStartPage.projectsRoot in settings.', root))}</p>`
            : tree.length === 0
                ? `<p class="folder-message">${escapeHtml(vscode.l10n.t('No folders in {0} yet.', root))}</p>`
                : `<ul class="tree" role="tree" aria-label="${escapeHtml(vscode.l10n.t('Folders in {0}', root))}">${renderTree(tree)}</ul>
                   <p class="folder-message folder-empty" hidden>${escapeHtml(vscode.l10n.t('No folders match'))}</p>`;

        const header = getHeaderSettings(root);
        const headerHtml = header.show && (header.title || header.subtitle)
            ? `<header class="header">
            ${header.title ? `<h1>${escapeHtml(header.title)}</h1>` : ''}
            ${header.subtitle ? `<p class="subtitle">${escapeHtml(header.subtitle)}</p>` : ''}
        </header>`
            : '';

        // JSON inside <script type="application/json"> is data, not code; escaping "<" stops a
        // project name like "</script>" from ending the tag early.
        const data = JSON.stringify({
            projects,
            openKeys: [...openKeys],
            sort: this._store.getSort(),
            filters: getRecentFilters(),
            triggers: getNewWindowTriggers(),
            gridSize: getGridSize(),
            layout: getLayoutSettings(),
            iconColors: getIconColors(),
            messages: {
                pin: vscode.l10n.t('Pin to top'),
                unpin: vscode.l10n.t('Unpin'),
                movePinEarlier: vscode.l10n.t('Move pinned project earlier'),
                movePinLater: vscode.l10n.t('Move pinned project later'),
                pinPosition: vscode.l10n.t('Change position among pinned projects (1 to {0})'),
                pinAtPosition: vscode.l10n.t('Pin at a position (1 to {0})'),
                open: vscode.l10n.t('Open'),
                missing: vscode.l10n.t('Missing'),
                workspace: vscode.l10n.t('Workspace'),
                openInNewWindow: vscode.l10n.t('Open in new window'),
                noRecentProjects: vscode.l10n.t('No recent projects found'),
                noSearchResults: vscode.l10n.t('No recent projects match your search'),
                allFiltered: vscode.l10n.t('All recent projects are hidden by the filters above'),
                projectSingular: vscode.l10n.t('{0} project'),
                projectPlural: vscode.l10n.t('{0} projects'),
                filteredProjects: vscode.l10n.t('{0} of {1} projects')
            }
        })
            .replace(/</g, '\\u003c');

        // Without a translation for VS Code's language the texts are the English defaults
        const language = vscode.l10n.bundle ? vscode.env.language : 'en';

        return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
    <link href="${media('welcome.css')}" rel="stylesheet">
    <title>${escapeHtml(vscode.l10n.t('Start Page'))}</title>
</head>
<body data-vscode-context='{"preventDefaultContextMenuItems": true}'>
    <button class="settings-button" data-action="openSettings" title="${escapeHtml(vscode.l10n.t('Start page settings'))}" aria-label="${escapeHtml(vscode.l10n.t('Start page settings'))}">${SETTINGS_SVG}</button>
    <div class="container">
        ${headerHtml}

        <section class="actions">
            <button class="action-button" data-action="newProject">${NEW_PROJECT_SVG} ${escapeHtml(vscode.l10n.t('New Project'))}</button>
            <button class="action-button" data-action="newFile">${NEW_FILE_SVG} ${escapeHtml(vscode.l10n.t('New File'))}</button>
            <button class="action-button" data-action="openFolder">${OPEN_FOLDER_SVG} ${escapeHtml(vscode.l10n.t('Open Folder'))}</button>
            <button class="action-button" data-action="cloneRepo">${CLONE_SVG} ${escapeHtml(vscode.l10n.t('Clone Repository'))}</button>
        </section>

        <div class="columns">
            <section class="folders">
                <div class="section-header">
                    <h2>${escapeHtml(vscode.l10n.t('Projects'))}</h2>
                    <span class="folders-root" title="${escapeHtml(root)}">${escapeHtml(root)}</span>
                </div>
                <input class="folder-filter" type="text" placeholder="${escapeHtml(vscode.l10n.t('Type to filter folders'))}" spellcheck="false" aria-label="${escapeHtml(vscode.l10n.t('Filter folders'))}"${rootExists ? '' : ' disabled'}>
                <div class="folder-scroll"><div class="folder-scroll-inner">${folderBody}</div></div>
            </section>

            <section class="recent-projects">
                <div class="section-header">
                    <h2>${escapeHtml(vscode.l10n.t('Recent Projects'))}</h2>
                    <div class="recent-tools">
                        <input class="recent-search" type="text" placeholder="${escapeHtml(vscode.l10n.t('Search name, location or note  ( / )'))}" spellcheck="false" aria-label="${escapeHtml(vscode.l10n.t('Search recent projects'))}">
                        <select class="recent-sort" aria-label="${escapeHtml(vscode.l10n.t('Sort recent projects'))}">
                            <option value="recent">${escapeHtml(vscode.l10n.t('Recently opened'))}</option>
                            <option value="name-asc">${escapeHtml(vscode.l10n.t('Name A-Z'))}</option>
                            <option value="name-desc">${escapeHtml(vscode.l10n.t('Name Z-A'))}</option>
                            <option value="location">${escapeHtml(vscode.l10n.t('Location'))}</option>
                        </select>
                        ${filterButton('hideMissing', vscode.l10n.t('Hide missing'), HIDE_MISSING_SVG)}
                        ${filterButton('pinnedOnly', vscode.l10n.t('Pinned only'), PINNED_ONLY_SVG)}
                    </div>
                </div>
                <div class="projects-grid" role="list" aria-label="${escapeHtml(vscode.l10n.t('Recent projects'))}"></div>
                <p class="no-projects" hidden></p>
                <div class="recent-footer">
                    <span class="recent-count"></span>
                    <div class="pager">
                        <button class="pager-button" data-page="-1" aria-label="${escapeHtml(vscode.l10n.t('Previous page'))}">&#8249;</button>
                        <span class="pager-label"></span>
                        <button class="pager-button" data-page="1" aria-label="${escapeHtml(vscode.l10n.t('Next page'))}">&#8250;</button>
                    </div>
                </div>
            </section>
        </div>
    </div>
    <script type="application/json" id="startpage-data">${data}</script>
    ${SCRIPTS.map(s => `<script nonce="${nonce}" src="${media(s)}"></script>`).join('\n    ')}
</body>
</html>`;
    }
}

/**
 * Markup for tree items, used for the first render and for children loaded later.
 * Anything with subfolders gets an arrow and aria-expanded; only groups arrive with children.
 */
function treeRenderer(icons: Map<string, string>): (nodes: FolderNode[]) => string {
    const render = (nodes: FolderNode[]): string => nodes.map(node => {
        const uri = vscode.Uri.file(node.path).toString();
        const isGroup = node.kind === 'group';
        const expandable = isGroup || node.hasSubfolders;
        const fallbackIcon = node.kind === 'project' ? PROJECT_SVG_16 : GROUP_SVG_16;
        return `
            <li class="tree-item" role="treeitem" data-kind="${node.kind}" data-name="${escapeHtml(node.name)}"
                data-path="${escapeHtml(node.path)}" data-uri="${escapeHtml(uri)}" data-key="${escapeHtml(uriKey(uri))}"
                data-custom-icon="${icons.has(pathKey(node.path))}"${expandable ? ' aria-expanded="false"' : ''}${expandable && !isGroup ? ' data-lazy="true"' : ''}>
                <div class="tree-row" tabindex="-1" title="${escapeHtml(node.path)}">
                    <span class="chevron">${expandable ? CHEVRON_SVG : ''}</span>
                    <span class="tree-icon">${iconHtml(resolveIcon(node.path, icons), fallbackIcon)}</span>
                    <span class="tree-name">${escapeHtml(node.name)}</span>
                    <span class="tree-open sr-only"></span>
                    ${isGroup ? `<span class="tree-count">${node.children.length}</span>` : ''}
                </div>
                ${expandable ? `<ul role="group">${render(node.children)}</ul>` : ''}
            </li>`;
    }).join('');
    return render;
}

/** An on/off filter of the recent projects; recents.js keeps aria-pressed in step with the setting. */
function filterButton(filter: keyof RecentFilters, label: string, svg: string): string {
    return `<button class="filter-button" data-filter="${filter}" aria-pressed="false" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">${svg}</button>`;
}

function iconHtml(icon: ResolvedIcon, fallbackSvg: string): string {
    switch (icon.kind) {
        case 'image': return `<img src="${escapeHtml(icon.src)}" alt="">`;
        case 'text': return `<span class="icon-text">${escapeHtml(icon.text)}</span>`;
        default: return fallbackSvg;
    }
}

function getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}

function escapeHtml(unsafe: string): string {
    return unsafe
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

const SETTINGS_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.25" stroke="currentColor" stroke-width="1.3"/><path d="M6.9 1.5h2.2l.35 1.75 1.2.7 1.7-.6 1.1 1.9-1.35 1.2v1.4l1.35 1.2-1.1 1.9-1.7-.6-1.2.7-.35 1.75H6.9l-.35-1.75-1.2-.7-1.7.6-1.1-1.9 1.35-1.2V7.35L2.55 6.15l1.1-1.9 1.7.6 1.2-.7L6.9 1.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const GROUP_SVG_16 = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 5V12C2 12.5523 2.44772 13 3 13H13C13.5523 13 14 12.5523 14 12V6C14 5.44772 13.5523 5 13 5H8L7 3H3C2.44772 3 2 3.44772 2 4V5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const PROJECT_SVG_16 = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 4L2 8L6 12M10 4L14 8L10 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M6 4L10 8L6 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const HIDE_MISSING_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M1.5 8C3 5 5.3 3.5 8 3.5S13 5 14.5 8C13 11 10.7 12.5 8 12.5S3 11 1.5 8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 13.5L13.5 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const PINNED_ONLY_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M9.5 1.5L14.5 6.5L11 8L8 11L8.5 13.5L2.5 7.5L5 8L8 5L9.5 1.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M5 11L1.5 14.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const NEW_PROJECT_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 5V12C2 12.5523 2.44772 13 3 13H13C13.5523 13 14 12.5523 14 12V6C14 5.44772 13.5523 5 13 5H8L7 3H3C2.44772 3 2 3.44772 2 4V5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 7V11M6 9H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const NEW_FILE_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M9 1H4C3.44772 1 3 1.44772 3 2V14C3 14.5523 3.44772 15 4 15H12C12.5523 15 13 14.5523 13 14V5L9 1Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 1V5H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 8V12M6 10H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const OPEN_FOLDER_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 5V12C2 12.5523 2.44772 13 3 13H13C13.5523 13 14 12.5523 14 12V6C14 5.44772 13.5523 5 13 5H8L7 3H3C2.44772 3 2 3.44772 2 4V5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CLONE_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/><path d="M5 8C5 6 6 4 8 4M11 8C11 10 10 12 8 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="5" cy="8" r="1" fill="currentColor"/><circle cx="11" cy="8" r="1" fill="currentColor"/></svg>`;
