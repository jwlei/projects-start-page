import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { RecentEntry } from './recentProjects';
import { ProjectKind, ProjectMeta } from './projectStore';
import { uriKey } from './openWindows';
import { describeProject } from './projectLabels';
import { pathKey, ResolvedIcon, resolveIcon } from './projectIcons';

/** One recent project as the webview sees it (serialised to JSON). */
export interface ProjectView {
    uri: string;
    kind: ProjectKind;
    name: string;
    location: string;
    remote?: string;
    /** Local folder used for icons and "Reveal"; for a workspace, the folder holding the .code-workspace file. */
    folderPath?: string;
    missing: boolean;
    pinned: boolean;
    pinOrder?: number;
    /** Open in some VS Code window right now. */
    isOpen: boolean;
    note?: string;
    color?: string;
    /** Position in VS Code's recent list; pinned projects VS Code has forgotten sort after it. */
    recency: number;
    icon: ResolvedIcon;
    hasCustomIcon: boolean;
}

export function buildProjectViews(
    entries: RecentEntry[],
    metas: Record<string, ProjectMeta>,
    icons: Map<string, string>,
    openKeys: Set<string>
): ProjectView[] {
    const views = entries.map((entry, index) => toView(entry.uri, entry.kind, index, metas, icons, openKeys));

    const listed = new Set(views.map(v => v.uri));
    let extra = entries.length;
    for (const meta of Object.values(metas)) {
        if (meta.pinned && !listed.has(meta.uri)) {
            views.push(toView(vscode.Uri.parse(meta.uri), meta.kind, extra++, metas, icons, openKeys));
        }
    }
    return views;
}

function toView(
    uri: vscode.Uri,
    kind: ProjectKind,
    recency: number,
    metas: Record<string, ProjectMeta>,
    icons: Map<string, string>,
    openKeys: Set<string>
): ProjectView {
    const id = uri.toString();
    const meta = metas[id];
    const labels = describeProject(uri, kind);
    const isLocal = uri.scheme === 'file';

    // Only local projects can be checked; a remote host may simply be offline right now
    const missing = isLocal && !fs.existsSync(uri.fsPath);
    const folderPath = isLocal ? (kind === 'workspace' ? path.dirname(uri.fsPath) : uri.fsPath) : undefined;

    return {
        uri: id,
        kind,
        ...labels,
        folderPath,
        missing,
        pinned: meta?.pinned === true,
        pinOrder: meta?.pinOrder,
        isOpen: openKeys.has(uriKey(id)),
        note: meta?.note,
        color: meta?.color,
        recency,
        icon: folderPath && !missing ? resolveIcon(folderPath, icons) : { kind: 'none' },
        hasCustomIcon: folderPath !== undefined && icons.has(pathKey(folderPath))
    };
}
