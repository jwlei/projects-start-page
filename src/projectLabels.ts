import * as path from 'path';

/** The parts of a URI the labels need; a plain object so this module needs no vscode import. */
export interface UriParts {
    scheme: string;
    authority: string;
    path: string;
    fsPath: string;
}

export interface ProjectLabels {
    name: string;
    location: string;
    /** e.g. "SSH: build-box", "WSL: Ubuntu"; undefined for local projects. */
    remote?: string;
}

const WORKSPACE_EXT = '.code-workspace';

export function describeProject(uri: UriParts, kind: 'folder' | 'workspace'): ProjectLabels {
    const isLocal = uri.scheme === 'file';
    // Remote paths are always posix, whatever OS VS Code runs on
    const fullPath = isLocal ? uri.fsPath : uri.path;
    const p = isLocal ? path : path.posix;

    let name = p.basename(fullPath) || fullPath;
    if (kind === 'workspace' && name.toLowerCase().endsWith(WORKSPACE_EXT)) {
        name = name.slice(0, -WORKSPACE_EXT.length);
    }
    return { name, location: p.dirname(fullPath), remote: remoteLabel(uri.scheme, uri.authority) };
}

/** Turns a remote authority such as "ssh-remote+myhost" or "wsl+Ubuntu" into a readable label. */
export function remoteLabel(scheme: string, authority: string): string | undefined {
    if (scheme === 'file') {
        return undefined;
    }
    if (scheme === 'vscode-vfs') {
        return authority === 'github' ? 'GitHub' : authority || 'Virtual';
    }
    if (scheme !== 'vscode-remote') {
        return scheme;
    }

    const plus = authority.indexOf('+');
    const kind = plus === -1 ? authority : authority.slice(0, plus);
    const target = plus === -1 ? '' : decodeURIComponent(authority.slice(plus + 1));

    switch (kind) {
        case 'ssh-remote': return `SSH: ${hexJsonField(target, 'hostName') ?? target}`;
        case 'wsl': return `WSL: ${target}`;
        case 'dev-container': return 'Dev Container';
        case 'attached-container': return 'Container';
        case 'codespaces': return `Codespaces: ${target}`;
        case 'tunnel': return `Tunnel: ${target}`;
        default: return target ? `${kind}: ${target}` : kind;
    }
}

/** Some remote extensions hex-encode a JSON object into the authority (e.g. SSH hosts with a user/port). */
function hexJsonField(value: string, field: string): string | undefined {
    if (!/^([0-9a-f]{2})+$/i.test(value)) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(Buffer.from(value, 'hex').toString('utf8'));
        return typeof parsed?.[field] === 'string' ? parsed[field] : undefined;
    } catch {
        return undefined;
    }
}
