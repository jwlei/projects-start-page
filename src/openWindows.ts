import * as fs from 'fs';
import * as path from 'path';

const RENEW_INTERVAL = 30_000;
const EXPIRES_AFTER = 4 * RENEW_INTERVAL; // an extension host can be busy for a while

/**
 * Which projects are open in any VS Code window. VS Code has no API for this, so every window
 * running the extension leaves a small file, named after its extension host's process id, in a
 * folder they all share. It renews that file regularly: one left by a crash expires, even when
 * its process id has been given to another program. No vscode import, so this runs in Node tests.
 */
export class OpenWindows {
    private readonly ownFile: string;
    private watcher: fs.FSWatcher | undefined;
    private timer: NodeJS.Timeout | undefined;
    private renewal: NodeJS.Timeout | undefined;
    private onChanged: (() => void) | undefined;
    private ownUris: string[] = [];
    private lastKeys = ''; // what openKeys last returned, to report real changes only

    constructor(private readonly dir: string, pid: number = process.pid) {
        this.ownFile = path.join(dir, `${pid}.json`);
    }

    /** Records what this window has open; an empty window leaves no file. Never throws. */
    announce(uris: string[]): void {
        this.ownUris = uris;
        try {
            if (uris.length === 0) {
                fs.rmSync(this.ownFile, { force: true });
                return;
            }
            fs.mkdirSync(this.dir, { recursive: true });
            fs.writeFileSync(this.ownFile, JSON.stringify(uris));
        } catch (error) {
            console.error('Failed to record the open project:', error);
        }
    }

    /** Keys (see uriKey) of everything open in a live window. Files of dead windows are removed. */
    openKeys(): Set<string> {
        const keys = new Set<string>();
        for (const name of this.files()) {
            const file = path.join(this.dir, name);
            try {
                if (!isLive(Number(name.slice(0, -'.json'.length)), fs.statSync(file).mtimeMs)) {
                    fs.rmSync(file, { force: true });
                    continue;
                }
                const uris: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
                if (Array.isArray(uris)) {
                    uris.forEach(uri => keys.add(uriKey(String(uri))));
                }
            } catch {
                // Being written or just removed by its window: the watcher reports the final state
            }
        }
        this.lastKeys = signature(keys);
        return keys;
    }

    /** Calls back when the set of open projects changes, also when a crashed window's file expires. */
    watch(onChanged: () => void): void {
        this.onChanged = onChanged;
        this.openKeys(); // the state to compare with
        this.renewal = setInterval(() => this.renew(), RENEW_INTERVAL);
        try {
            fs.mkdirSync(this.dir, { recursive: true });
            this.watcher = fs.watch(this.dir, () => {
                clearTimeout(this.timer);
                this.timer = setTimeout(() => this.check(), 200); // once per burst
            });
            this.watcher.on('error', () => this.watcher?.close());
        } catch (error) {
            console.error('Failed to watch the open projects:', error); // the timer still checks
        }
    }

    /** Keeps this window's file from expiring, and looks for files that have. */
    renew(): void {
        if (this.ownUris.length > 0) {
            try {
                const now = new Date();
                fs.utimesSync(this.ownFile, now, now);
            } catch {
                this.announce(this.ownUris); // removed by another window, e.g. after the computer slept
            }
        }
        this.check();
    }

    private check(): void {
        const before = this.lastKeys;
        if (signature(this.openKeys()) !== before) {
            this.onChanged?.();
        }
    }

    dispose(): void {
        this.onChanged = undefined;
        clearInterval(this.renewal);
        clearTimeout(this.timer);
        this.watcher?.close();
        this.announce([]);
    }

    private files(): string[] {
        try {
            return fs.readdirSync(this.dir).filter(name => /^\d+\.json$/.test(name));
        } catch {
            return [];
        }
    }
}

/** Comparable form of a URI: Windows and macOS paths ignore case. */
export function uriKey(uri: string, platform: string = process.platform): string {
    const key = uri.length > 1 ? uri.replace(/\/+$/, '') : uri;
    return uri.startsWith('file:') && platform !== 'linux' ? key.toLowerCase() : key;
}

function signature(keys: Set<string>): string {
    return [...keys].sort().join('\n');
}

/** The file was renewed recently and the process still runs; neither is enough (process ids get reused). */
function isLive(pid: number, renewedAt: number): boolean {
    if (renewedAt < Date.now() - EXPIRES_AFTER) {
        return false;
    }
    try {
        process.kill(pid, 0); // signal 0 only checks that the process exists
        return true;
    } catch (error) {
        return (error as NodeJS.ErrnoException).code === 'EPERM';
    }
}
