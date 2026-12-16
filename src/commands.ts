import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { validateProjectName } from './projectName';
import { buildIconLookup, IMAGE_EXTENSIONS, isImagePath, pathKey } from './projectIcons';
import { getConfiguredIcons, getProjectsRoot, updateConfiguredIcon } from './settings';
import { ProjectKind, ProjectStore, SortMode } from './projectStore';

/**
 * What the webview attaches to a project for right-click menus (data-vscode-context) and
 * sends with messages. Every field is optional because it arrives from the page.
 */
export interface ProjectContext {
    projectUri?: string;
    projectKind?: ProjectKind;
    projectName?: string;
    folderPath?: string;
    missing?: boolean;
}

export const TAG_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const;

/** Every user action on a project, shared by the page's messages and the right-click commands. */
export class ProjectActions {
    constructor(
        private readonly store: ProjectStore,
        /** Called after pins, notes or the list change so the page can re-render. */
        private readonly onChanged: () => void
    ) {}

    async open(ctx: ProjectContext, newWindow: boolean): Promise<void> {
        if (ctx.missing) {
            const choice = await vscode.window.showWarningMessage(
                vscode.l10n.t('{0} no longer exists on disk.', ctx.projectName ?? vscode.l10n.t('This project')),
                vscode.l10n.t('Remove from Recents'));
            if (choice) {
                await this.remove(ctx);
            }
            return;
        }
        const uri = ctx.projectUri ? vscode.Uri.parse(ctx.projectUri)
            : ctx.folderPath ? vscode.Uri.file(ctx.folderPath) : undefined;
        if (uri) {
            // Works for folders, .code-workspace files and vscode-remote:// URIs alike
            await vscode.commands.executeCommand('vscode.openFolder', uri, { forceNewWindow: newWindow });
        }
    }

    async setPinned(ctx: ProjectContext, pinned: boolean): Promise<void> {
        const target = resolveTarget(ctx);
        if (target) {
            await this.store.update(target.uri, target.kind, { pinned });
            this.onChanged();
        }
    }

    async togglePin(ctx: ProjectContext): Promise<void> {
        const target = resolveTarget(ctx);
        if (target) {
            await this.setPinned(ctx, !this.store.get(target.uri)?.pinned);
        }
    }

    async editNoteAndColor(ctx: ProjectContext): Promise<void> {
        const target = resolveTarget(ctx);
        if (!target) {
            return;
        }
        const current = this.store.get(target.uri);
        const name = ctx.projectName ?? target.uri;

        const note = await vscode.window.showInputBox({
            title: vscode.l10n.t('Note for {0} (1/2)', name),
            prompt: vscode.l10n.t('Short note shown on the card and included in search. Leave empty for none.'),
            value: current?.note ?? '',
            validateInput: v => v.trim().length > 80 ? vscode.l10n.t('Keep it under 80 characters') : undefined
        });
        if (note === undefined) {
            return; // Escape cancels the whole edit
        }

        const picked = await vscode.window.showQuickPick(
            [{ label: vscode.l10n.t('No colour'), color: undefined as string | undefined },
             ...TAG_COLORS.map(c => ({ label: vscode.l10n.t(c[0].toUpperCase() + c.slice(1)), color: c as string | undefined }))]
                .map(item => ({ ...item, description: item.color === current?.color ? vscode.l10n.t('current') : undefined })),
            { title: vscode.l10n.t('Colour tag for {0} (2/2)', name) }
        );

        await this.store.update(target.uri, target.kind, {
            note: note.trim() || undefined,
            color: picked ? picked.color : current?.color // Escape here keeps the colour, saves the note
        });
        this.onChanged();
    }

    /** Removes the project from VS Code's recent list and forgets our pin/note/colour. */
    async remove(ctx: ProjectContext): Promise<void> {
        const target = resolveTarget(ctx);
        if (!target) {
            return;
        }
        await vscode.commands.executeCommand('vscode.removeFromRecentlyOpened', vscode.Uri.parse(target.uri));
        await this.store.forget(target.uri);
        this.onChanged();
    }

    async setSort(sort: SortMode): Promise<void> {
        await this.store.setSort(sort);
    }

    async createNewProject(): Promise<void> {
        const root = getProjectsRoot();
        const name = await vscode.window.showInputBox({
            title: vscode.l10n.t('New Project'),
            prompt: vscode.l10n.t('Creates a folder in {0} and opens it. Use a slash to put it in a group, e.g. 1_Misc/my-tool', root),
            placeHolder: vscode.l10n.t('my-project'),
            validateInput: value => validateProjectName(value, (message, ...args) => vscode.l10n.t(message, ...args))
                ?? (fs.existsSync(path.join(root, value.trim())) ? vscode.l10n.t('That folder already exists') : undefined)
        });
        if (name === undefined) {
            return;
        }
        const target = path.join(root, name.trim());
        await vscode.workspace.fs.createDirectory(vscode.Uri.file(target));
        await this.open({ folderPath: target }, false);
    }

    async setIcon(ctx: ProjectContext): Promise<void> {
        const folderPath = ctx.folderPath;
        if (!folderPath) {
            return; // remote projects have no local folder to read an image from
        }
        const title = vscode.l10n.t('Icon for {0}', ctx.projectName ?? path.basename(folderPath));
        const current = buildIconLookup(getConfiguredIcons()).get(pathKey(folderPath));

        const choice = await vscode.window.showQuickPick(
            [
                { id: 'text', label: vscode.l10n.t('$(smiley) Emoji or text'), description: vscode.l10n.t('e.g. 🚀 or API') },
                { id: 'image', label: vscode.l10n.t('$(file-media) Image file...'), description: IMAGE_EXTENSIONS.join(', ') }
            ],
            { title }
        );
        if (choice?.id === 'text') {
            const text = await vscode.window.showInputBox({
                title,
                prompt: vscode.l10n.t('An emoji or up to 4 characters. Win+. opens the emoji picker.'),
                value: current && !isImagePath(current) ? current : '',
                validateInput: v => [...v.trim()].length > 4 ? vscode.l10n.t('Keep it to an emoji or up to 4 characters') : undefined
            });
            if (text?.trim()) {
                await updateConfiguredIcon(folderPath, text.trim());
            }
        } else if (choice?.id === 'image') {
            const picked = await vscode.window.showOpenDialog({
                title,
                defaultUri: vscode.Uri.file(folderPath),
                canSelectMany: false,
                filters: { [vscode.l10n.t('Images')]: IMAGE_EXTENSIONS }
            });
            if (picked?.[0]) {
                await updateConfiguredIcon(folderPath, toStoredImagePath(folderPath, picked[0].fsPath));
            }
        }
    }

    async removeIcon(ctx: ProjectContext): Promise<void> {
        if (ctx.folderPath) {
            await updateConfiguredIcon(ctx.folderPath, undefined);
        }
    }

    async revealInOS(ctx: ProjectContext): Promise<void> {
        if (ctx.folderPath) {
            await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(ctx.folderPath));
        }
    }
}

/** A tree folder has only a path; a recent card has its exact URI (workspace file, remote...). */
function resolveTarget(ctx: ProjectContext): { uri: string; kind: ProjectKind } | undefined {
    if (ctx.projectUri) {
        return { uri: ctx.projectUri, kind: ctx.projectKind ?? 'folder' };
    }
    return ctx.folderPath ? { uri: vscode.Uri.file(ctx.folderPath).toString(), kind: 'folder' } : undefined;
}

/** Images inside the project are stored relative, so the setting survives moving the folder. */
function toStoredImagePath(folderPath: string, imagePath: string): string {
    const relative = path.relative(folderPath, imagePath);
    return relative && !relative.startsWith('..') && !path.isAbsolute(relative) ? relative : imagePath;
}
