import * as path from 'path';

const INVALID_CHARS = /[<>:"|?*\x00-\x1f]/;
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * Validates a new project name typed by the user. Slashes are allowed so a project can go
 * straight into a group, e.g. "2_Game_Valheim/NewMod".
 * Returns an error message, or undefined when the name is valid.
 */
export function validateProjectName(input: string, translate: (message: string, ...args: string[]) => string = (message, ...args) =>
    message.replace(/\{(\d+)\}/g, (_, index: string) => args[Number(index)] ?? `{${index}}`)): string | undefined {
    const name = input.trim();
    if (!name) {
        return translate('Enter a folder name');
    }
    if (path.isAbsolute(name) || /^[a-z]:/i.test(name)) {
        return translate('Use a name inside the projects folder, not a full path');
    }
    for (const part of name.split(/[\\/]/)) {
        if (!part) {
            return translate('Remove the empty folder name (double or trailing slash)');
        }
        if (part === '.' || part === '..') {
            return translate('"." and ".." are not allowed');
        }
        if (INVALID_CHARS.test(part)) {
            return translate('"{0}" contains a character Windows does not allow: < > : " | ? *', part);
        }
        if (/[. ]$/.test(part)) {
            return translate('"{0}" cannot end with a dot or a space', part);
        }
        if (RESERVED_NAMES.test(part)) {
            return translate('"{0}" is a reserved name on Windows', part);
        }
    }
    return undefined;
}
