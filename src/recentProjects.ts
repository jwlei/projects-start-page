import * as vscode from 'vscode';
import { ProjectKind } from './projectStore';

export interface RecentEntry {
    uri: vscode.Uri;
    kind: ProjectKind;
}

interface RecentlyOpenedItem {
    folderUri?: vscode.Uri;
    workspace?: { configPath: vscode.Uri };
    fileUri?: vscode.Uri;
}

/**
 * All recent folders and multi-root workspaces, most recent first. A workspace keeps the URI
 * of its .code-workspace file and a remote project keeps its vscode-remote:// URI, so opening
 * either reopens exactly what was opened before.
 */
export async function getRecentEntries(): Promise<RecentEntry[]> {
    try {
        // Internal VS Code command (underscore prefix): not public API, so guard every field
        const recent = await vscode.commands.executeCommand<{ workspaces?: RecentlyOpenedItem[] }>('_workbench.getRecentlyOpened');
        const entries: RecentEntry[] = [];
        for (const item of recent?.workspaces ?? []) {
            if (item.folderUri) {
                entries.push({ uri: toUri(item.folderUri), kind: 'folder' });
            } else if (item.workspace?.configPath) {
                entries.push({ uri: toUri(item.workspace.configPath), kind: 'workspace' });
            }
        }
        return entries;
    } catch (error) {
        console.error('Failed to get recent projects:', error);
        return [];
    }
}

/** Revived Uri instances normally, but fall back to plain {scheme, path, ...} objects. */
function toUri(value: vscode.Uri): vscode.Uri {
    return value instanceof vscode.Uri ? value : vscode.Uri.from(value);
}
