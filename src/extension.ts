import * as vscode from 'vscode';
import { WelcomePanel } from './welcomePanel';
import { ProjectActions, ProjectContext } from './commands';
import { ProjectStore } from './projectStore';
import { OpenWindows } from './openWindows';
import { SECTION } from './settings';
import { showFeedbackMenu } from './settingsMenu';
import { createStatusBarButton } from './statusBarButton';

export function activate(context: vscode.ExtensionContext) {
    const store = new ProjectStore(context.globalState);
    const actions = new ProjectActions(store, () => WelcomePanel.currentPanel?.sendProjects());
    const openWindows = new OpenWindows(vscode.Uri.joinPath(context.globalStorageUri, 'open-windows').fsPath);
    const show = () => WelcomePanel.createOrShow(context.extensionUri, store, actions, openWindows);

    // Tell the other windows what this one has open, and follow what they open and close
    openWindows.announce(currentProjectUris());
    openWindows.watch(() => WelcomePanel.currentPanel?.sendProjects());

    // Right-click menu commands receive the card's data-vscode-context object as their argument
    const onProject = (id: string, run: (ctx: ProjectContext) => unknown) =>
        vscode.commands.registerCommand(id, (ctx?: ProjectContext) => ctx && run(ctx));

    // The filters in the page's sort list only need fresh projects, and the status bar button is not on the page;
    // every other setting reloads the page
    const reloadSettings = Object.keys(context.extension.packageJSON.contributes.configuration.properties)
        .filter(key => !key.startsWith(`${SECTION}.recent.`) && !key.startsWith(`${SECTION}.statusBar.`))
        .concat('files.dialog.defaultPath');

    context.subscriptions.push(
        openWindows,
        createStatusBarButton(),
        vscode.workspace.onDidChangeWorkspaceFolders(() => openWindows.announce(currentProjectUris())),
        vscode.commands.registerCommand('projectsStartPage.show', show),
        vscode.commands.registerCommand('projectsStartPage.newProject', () => actions.createNewProject()),
        vscode.commands.registerCommand('projectsStartPage.feedback', showFeedbackMenu),
        onProject('projectsStartPage.openInNewWindow', ctx => actions.open(ctx, true)),
        onProject('projectsStartPage.pin', ctx => actions.setPinned(ctx, true)),
        onProject('projectsStartPage.unpin', ctx => actions.setPinned(ctx, false)),
        onProject('projectsStartPage.editNote', ctx => actions.editNoteAndColor(ctx)),
        onProject('projectsStartPage.removeFromList', ctx => actions.remove(ctx)),
        onProject('projectsStartPage.revealInOS', ctx => actions.revealInOS(ctx)),
        onProject('projectsStartPage.setIcon', ctx => actions.setIcon(ctx)),
        onProject('projectsStartPage.removeIcon', ctx => actions.removeIcon(ctx)),

        // Icons, root folder and new-window settings show up immediately, also when edited in settings.json
        vscode.workspace.onDidChangeConfiguration(e => {
            if (reloadSettings.some(key => e.affectsConfiguration(key))) {
                WelcomePanel.currentPanel?.refresh();
            } else if (e.affectsConfiguration(`${SECTION}.recent`)) {
                WelcomePanel.currentPanel?.sendProjects();
            }
        })
    );

    initializeWelcomeSettings(context);

    if (!vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0) {
        show();
    }
}

/** This window's folders, plus its .code-workspace file if it has a saved one. */
function currentProjectUris(): string[] {
    const uris = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri);
    const workspaceFile = vscode.workspace.workspaceFile;
    if (workspaceFile && workspaceFile.scheme !== 'untitled') {
        uris.push(workspaceFile);
    }
    return uris.map(uri => uri.toString());
}

/** On first run, turn off VS Code's own welcome page so the two don't both open. */
async function initializeWelcomeSettings(context: vscode.ExtensionContext): Promise<void> {
    if (!context.globalState.get<boolean>('welcomeInitialized')) {
        await vscode.workspace.getConfiguration().update('workbench.startupEditor', 'none', vscode.ConfigurationTarget.Global);
        await context.globalState.update('welcomeInitialized', true);
    }
}

export function deactivate() {}
