import * as vscode from 'vscode';

const REPO = 'https://github.com/jwlei/projects-start-page';
const EXTENSION_ID = 'jwlei.projects-start-page';

interface MenuItem extends vscode.QuickPickItem {
    run: () => Thenable<unknown>;
}

const openUrl = (url: string) => () => vscode.env.openExternal(vscode.Uri.parse(url));

const FEEDBACK_ITEMS: MenuItem[] = [
    { label: vscode.l10n.t('$(bug) Report an Issue'), description: vscode.l10n.t('Something is broken'), run: openUrl(`${REPO}/issues/new?labels=bug`) },
    { label: vscode.l10n.t('$(lightbulb) Suggest a Feature'), description: vscode.l10n.t('An idea or improvement'), run: openUrl(`${REPO}/issues/new?labels=enhancement`) },
    { label: vscode.l10n.t('$(git-pull-request) Contribute'), description: vscode.l10n.t('Open a pull request on GitHub'), run: openUrl(`${REPO}/pulls`) }
];

/** The gear on the start page: settings first, then the ways to give feedback. */
export async function showSettingsMenu(): Promise<void> {
    const settings: MenuItem = {
        label: vscode.l10n.t('$(settings-gear) Settings'),
        description: vscode.l10n.t('Grid size, header, projects folder...'),
        run: () => vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${EXTENSION_ID}`)
    };
    await pick([settings, { label: vscode.l10n.t('Feedback'), kind: vscode.QuickPickItemKind.Separator, run: async () => undefined }, ...FEEDBACK_ITEMS],
        vscode.l10n.t('Projects Start Page'));
}

export async function showFeedbackMenu(): Promise<void> {
    await pick(FEEDBACK_ITEMS, vscode.l10n.t('Projects Start Page: Feedback'));
}

async function pick(items: MenuItem[], title: string): Promise<void> {
    const choice = await vscode.window.showQuickPick(items, { title });
    await choice?.run();
}
