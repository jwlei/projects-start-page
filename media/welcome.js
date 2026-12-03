// Shared setup for the page scripts: the VS Code API (which may only be acquired once),
// the data the extension rendered in, saved view state and the new-window rules.
(function () {
    'use strict';

    const vscode = acquireVsCodeApi();
    const data = JSON.parse(document.getElementById('launchpad-data').textContent);

    // Survives the webview being torn down when its tab is hidden
    const state = Object.assign(
        { query: '', page: 0, focusUri: null, expanded: [], filter: '', scroll: 0 },
        vscode.getState() || {}
    );

    const triggers = new Set(data.triggers);

    const Launchpad = {
        data,
        state,
        projects: data.projects,
        save: () => vscode.setState(state),
        post: (command, extra) => vscode.postMessage(Object.assign({ command }, extra)),
        showNewWindowButton: triggers.has('button'),

        /** Ctrl/Cmd+click opens in a new window, if that trigger is enabled. */
        isNewWindowClick: e => triggers.has('modifierClick') && (e.ctrlKey || e.metaKey),
        isNewWindowMiddleClick: e => triggers.has('middleClick') && e.button === 1,

        isTyping: el => !!el && ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName),

        /** Recents.js calls this when fresh project data arrives; the tree listens for pin changes. */
        setProjects(projects) {
            Launchpad.projects = projects;
            document.dispatchEvent(new CustomEvent('launchpad:projects'));
        }
    };

    // Middle-click would otherwise start Chromium's autoscroll
    document.addEventListener('mousedown', e => {
        if (e.button === 1 && triggers.has('middleClick') && e.target.closest('.project-card, .tree-row')) {
            e.preventDefault();
        }
    });

    document.querySelectorAll('.action-button, .settings-button').forEach(button => {
        button.addEventListener('click', () => Launchpad.post(button.dataset.action));
    });

    window.Launchpad = Launchpad;
})();
