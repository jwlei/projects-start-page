import * as vscode from 'vscode';
import { SECTION } from './settings';

/**
 * Status bar button that opens the start page. The highest priority an extension can pass puts it
 * at the far left; only VS Code's own remote indicator (infinite priority) stays before it.
 */
export function createStatusBarButton(): vscode.Disposable {
    const button = vscode.window.createStatusBarItem('projectsStartPage.home', vscode.StatusBarAlignment.Left, Number.MAX_SAFE_INTEGER);
    button.name = vscode.l10n.t('Projects Start Page');
    button.text = '$(home)';
    button.tooltip = vscode.l10n.t('Show the start page');
    button.accessibilityInformation = { label: vscode.l10n.t('Show the start page'), role: 'button' };
    button.command = 'projectsStartPage.show';

    const applySetting = () => vscode.workspace.getConfiguration(SECTION).get<boolean>('statusBar.show', true) ? button.show() : button.hide();
    applySetting();

    return vscode.Disposable.from(button, vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration(`${SECTION}.statusBar`)) {
            applySetting();
        }
    }));
}
