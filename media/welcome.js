// Shared setup for the page scripts: the VS Code API (which may only be acquired once),
// the data the extension rendered in, saved view state and the new-window rules.
(function () {
    'use strict';

    const vscode = acquireVsCodeApi();
    const data = JSON.parse(document.getElementById('startpage-data').textContent);

    // Survives the webview being torn down when its tab is hidden
    const state = Object.assign(
        { query: '', page: 0, focusUri: null, expanded: [], filter: '', scroll: 0 },
        vscode.getState() || {}
    );

    const triggers = new Set(data.triggers);

    // Layout as CSS variables (CSSOM: the CSP blocks inline style attributes)
    const layout = data.layout || { maxWidth: { amount: 1280, unit: 'px' }, maxHeight: { amount: 720, unit: 'px' }, recentAlign: 'center' };
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--max-width', layout.maxWidth.unit === '%' ? layout.maxWidth.amount + 'vw' : layout.maxWidth.amount + 'px');
    rootStyle.setProperty('--recent-align', { top: 'start', center: 'center', bottom: 'end' }[layout.recentAlign] || 'center');

    const MIN_EXPLORER_HEIGHT = 240;
    const toPixels = (length, windowSize) => length.unit === '%' ? windowSize * length.amount / 100 : length.amount;

    /**
     * The explorer takes the window's free height, up to layout.maxHeight. Everything else on
     * the page (padding, buttons, titles, filter box) is measured, not assumed, so hiding the
     * header or changing the font size just works. Stacked on a narrow window, it takes 60%.
     */
    function fitExplorer() {
        const scroller = document.querySelector('.folder-scroll');
        const container = document.querySelector('.container');
        const folders = document.querySelector('.folders');
        const recent = document.querySelector('.recent-projects');
        if (!scroller || !container) { return; }

        const cap = toPixels(layout.maxHeight, window.innerHeight);
        const stacked = folders && recent && folders.offsetTop !== recent.offsetTop;
        let free;
        if (stacked) {
            free = window.innerHeight * 0.6;
        } else {
            const bodyStyle = getComputedStyle(document.body);
            const padding = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
            // The scroller stretches with its row, so container minus scroller is everything else
            const rest = container.getBoundingClientRect().height - scroller.getBoundingClientRect().height;
            free = window.innerHeight - padding - rest;
        }
        rootStyle.setProperty('--explorer-height', Math.round(Math.max(MIN_EXPLORER_HEIGHT, Math.min(cap, free))) + 'px');

        // recents.js fits its rows to the explorer once it has its new height
        document.dispatchEvent(new CustomEvent('startpage:layout'));
    }

    const StartPage = {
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
            StartPage.projects = projects;
            document.dispatchEvent(new CustomEvent('startpage:projects'));
        }
    };

    // Middle-click would otherwise start Chromium's autoscroll
    document.addEventListener('mousedown', e => {
        if (e.button === 1 && triggers.has('middleClick') && e.target.closest('.project-card, .tree-row')) {
            e.preventDefault();
        }
    });

    document.querySelectorAll('.action-button, .settings-button').forEach(button => {
        button.addEventListener('click', () => StartPage.post(button.dataset.action));
    });

    window.StartPage = StartPage;

    // After the other scripts have run (they listen for startpage:layout), and once per frame on resize
    document.addEventListener('DOMContentLoaded', fitExplorer);
    let pending = 0;
    window.addEventListener('resize', () => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(fitExplorer);
    });
})();
