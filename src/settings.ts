import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import { pathKey } from './projectIcons';
import { LayoutLength, parseLength, parseMargin } from './layoutLength';
import { IconColors, parseIconBackground } from './iconBackground';

export const SECTION = 'projectsStartPage';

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

/** Colours behind and on the card icons; undefined ("auto") leaves them to the theme. */
export function getIconColors(): IconColors | undefined {
    return parseIconBackground(vscode.workspace.getConfiguration(SECTION).get('iconBackground'));
}

/** "columns x rows" for the page, e.g. "3x4" or "3xauto"; the page parses it (see parseGridSize). */
export function getGridSize(): string {
    const config = vscode.workspace.getConfiguration(SECTION);
    const columns = config.get<number>('grid.columns', 3);
    const rows = String(config.get<string | number>('grid.rows', '7'));
    return `${columns}x${rows}`;
}

/** On/off filters of the recent projects, also offered in the page's sort list. */
export interface RecentFilters {
    hideMissing: boolean;
    pinnedOnly: boolean;
}

export function getRecentFilters(): RecentFilters {
    const config = vscode.workspace.getConfiguration(SECTION);
    return {
        hideMissing: config.get<boolean>('recent.hideMissing', false),
        pinnedOnly: config.get<boolean>('recent.pinnedOnly', false)
    };
}

export async function updateRecentFilter(filter: keyof RecentFilters, on: boolean): Promise<void> {
    await vscode.workspace.getConfiguration(SECTION).update(`recent.${filter}`, on, vscode.ConfigurationTarget.Global);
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
        title: config.get<string>('header.title', vscode.l10n.t('Welcome to VS Code')).trim(),
        subtitle: config.get<string>('header.subtitle', vscode.l10n.t('Pick up a recent project, or find one in ${projectsRoot}'))
            .split('${projectsRoot}').join(projectsRoot).trim()
    };
}

export type RecentAlign = 'fill' | 'top' | 'center' | 'bottom';
const RECENT_ALIGNS: RecentAlign[] = ['fill', 'top', 'center', 'bottom'];

export interface LayoutSettings {
    maxWidth: LayoutLength;
    /** Side margins; undefined centres the page within maxWidth. */
    marginLeft?: LayoutLength;
    marginRight?: LayoutLength;
    maxHeight: LayoutLength;
    recentAlign: RecentAlign;
}

/** Page width, side margins and explorer height limits (px or % of the window), and the recent column's alignment. */
export function getLayoutSettings(): LayoutSettings {
    const config = vscode.workspace.getConfiguration(SECTION);
    const align = config.get<RecentAlign>('layout.recentAlign', 'fill');
    return {
        maxWidth: parseLength(config.get('layout.maxWidth'), { amount: 1280, unit: 'px' }, 800, 6000),
        marginLeft: parseMargin(config.get('layout.marginLeft')),
        marginRight: parseMargin(config.get('layout.marginRight')),
        maxHeight: parseLength(config.get('layout.maxHeight'), { amount: 720, unit: 'px' }, 240, 4000),
        recentAlign: RECENT_ALIGNS.includes(align) ? align : 'fill'
    };
}
