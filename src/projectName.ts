import * as path from 'path';

const INVALID_CHARS = /[<>:"|?*\x00-\x1f]/;
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * Validates a new project name typed by the user. Slashes are allowed so a project can go
 * straight into a group, e.g. "2_Game_Valheim/NewMod".
 * Returns an error message, or undefined when the name is valid.
 */
export function validateProjectName(input: string): string | undefined {
    const name = input.trim();
    if (!name) {
        return 'Enter a folder name';
    }
    if (path.isAbsolute(name) || /^[a-z]:/i.test(name)) {
        return 'Use a name inside the projects folder, not a full path';
    }
    for (const part of name.split(/[\\/]/)) {
        if (!part) {
            return 'Remove the empty folder name (double or trailing slash)';
        }
        if (part === '.' || part === '..') {
            return '"." and ".." are not allowed';
        }
        if (INVALID_CHARS.test(part)) {
            return `"${part}" contains a character Windows does not allow: < > : " | ? *`;
        }
        if (/[. ]$/.test(part)) {
            return `"${part}" cannot end with a dot or a space`;
        }
        if (RESERVED_NAMES.test(part)) {
            return `"${part}" is a reserved name on Windows`;
        }
    }
    return undefined;
}
