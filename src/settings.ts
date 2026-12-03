import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import { pathKey } from './projectIcons';

export const SECTION = 'projectLaunchpad';

export type NewWindowTrigger = 'button' | 'modifierClick' | 'middleClick';
const ALL_TRIGGERS: NewWindowTrigger[] = ['button', 'modifierClick', 'middleClick'];

/** Own setting first, then the folder VS Code's open dialogs start in, then home. */
export function getProjectsRoot(): string {
    const own = vscode.workspace.getConfiguration(SECTION).get<string>('projectsRoot', '').trim();
    const dialogDefault = vscode.workspace.getConfiguration('files.dialog').get<string>('defaultPath', '').trim();
    return path.normalize(own || dialogDefault || os.homedir());
}

export function getNewWindowTriggers(): NewWindowTrigger[] {
    const value = vscode.workspace.getConfiguration(SECTION).get<string[]>('newWindowTriggers', ['modifierClick', 'middleClick']);
    return ALL_TRIGGERS.filter(t => Array.isArray(value) && value.includes(t));
}

export function getConfiguredIcons(): Record<string, string> {
    return vscode.workspace.getConfiguration(SECTION).get<Record<string, string>>('projectIcons', {});
}

/** Sets (or with undefined, removes) the icon for one folder in user settings. */
export async function updateConfiguredIcon(folderPath: string, icon: string | undefined): Promise<void> {
    const icons = { ...getConfiguredIcons() };
    for (const key of Object.keys(icons)) {
        if (pathKey(key) === pathKey(folderPath)) {
            delete icons[key];
        }
    }
    if (icon) {
        icons[path.normalize(folderPath)] = icon;
    }
    await vscode.workspace.getConfiguration(SECTION).update('projectIcons', icons, vscode.ConfigurationTarget.Global);
}

/** Raw "columns x rows" value; the page parses and validates it (see parseGridSize). */
export function getGridSize(): string {
    return vscode.workspace.getConfiguration(SECTION).get<string>('gridSize', '3x3');
}

export interface HeaderSettings {
    show: boolean;
    title: string;
    subtitle: string;
}

/** The subtitle may say ${projectsRoot}; an empty title or subtitle hides that line. */
export function getHeaderSettings(projectsRoot: string): HeaderSettings {
    const config = vscode.workspace.getConfiguration(SECTION);
    return {
        show: config.get<boolean>('header.show', true),
        title: config.get<string>('header.title', 'Welcome to VS Code').trim(),
        subtitle: config.get<string>('header.subtitle', 'Pick up a recent project, or find one in ${projectsRoot}')
            .split('${projectsRoot}').join(projectsRoot).trim()
    };
}
