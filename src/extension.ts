import * as vscode from 'vscode';
import { WelcomePanel } from './welcomePanel';
import { ProjectActions, ProjectContext } from './commands';
import { ProjectStore } from './projectStore';
import { SECTION } from './settings';
import { showFeedbackMenu } from './settingsMenu';

export function activate(context: vscode.ExtensionContext) {
    const store = new ProjectStore(context.globalState);
    const actions = new ProjectActions(store, () => WelcomePanel.currentPanel?.sendProjects());
    const show = () => WelcomePanel.createOrShow(context.extensionUri, store, actions);

    // Right-click menu commands receive the card's data-vscode-context object as their argument
    const onProject = (id: string, run: (ctx: ProjectContext) => unknown) =>
        vscode.commands.registerCommand(id, (ctx?: ProjectContext) => ctx && run(ctx));

    context.subscriptions.push(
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
            if (e.affectsConfiguration(SECTION) || e.affectsConfiguration('files.dialog.defaultPath')) {
                WelcomePanel.currentPanel?.refresh();
            }
        })
    );

    initializeWelcomeSettings(context);

    if (!vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0) {
        show();
    }
}

/** On first run, turn off VS Code's own welcome page so the two don't both open. */
async function initializeWelcomeSettings(context: vscode.ExtensionContext): Promise<void> {
    if (!context.globalState.get<boolean>('welcomeInitialized')) {
        await vscode.workspace.getConfiguration().update('workbench.startupEditor', 'none', vscode.ConfigurationTarget.Global);
        await context.globalState.update('welcomeInitialized', true);
    }
}

export function deactivate() {}
