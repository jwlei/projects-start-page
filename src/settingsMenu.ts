import * as vscode from 'vscode';

const REPO = 'https://github.com/jwlei/projects-start-page';
const EXTENSION_ID = 'jwlei.projects-start-page';

interface MenuItem extends vscode.QuickPickItem {
    run: () => Thenable<unknown>;
}

const openUrl = (url: string) => () => vscode.env.openExternal(vscode.Uri.parse(url));

const FEEDBACK_ITEMS: MenuItem[] = [
    { label: '$(bug) Report an Issue', description: 'Something is broken', run: openUrl(`${REPO}/issues/new?labels=bug`) },
    { label: '$(lightbulb) Suggest a Feature', description: 'An idea or improvement', run: openUrl(`${REPO}/issues/new?labels=enhancement`) },
    { label: '$(git-pull-request) Contribute', description: 'Open a pull request on GitHub', run: openUrl(`${REPO}/pulls`) }
];

/** The gear on the start page: settings first, then the ways to give feedback. */
export async function showSettingsMenu(): Promise<void> {
    const settings: MenuItem = {
        label: '$(settings-gear) Settings',
        description: 'Grid size, header, projects folder...',
        run: () => vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${EXTENSION_ID}`)
    };
    await pick([settings, { label: 'Feedback', kind: vscode.QuickPickItemKind.Separator, run: async () => undefined }, ...FEEDBACK_ITEMS],
        'Projects Start Page');
}

export async function showFeedbackMenu(): Promise<void> {
    await pick(FEEDBACK_ITEMS, 'Projects Start Page: Feedback');
}

async function pick(items: MenuItem[], title: string): Promise<void> {
    const choice = await vscode.window.showQuickPick(items, { title });
    await choice?.run();
}
