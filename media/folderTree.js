// The mirror of the projects folder.
//  - Group (only subfolders): click expands it, double-click opens it.
//  - Project or subfolder: click opens it, its arrow expands it (children load on demand).
//  - Middle-click / Ctrl+click opens in a new window (per projectsStartPage.newWindowTriggers).
(function () {
    'use strict';

    const app = window.StartPage;
    const { state } = app;

    const tree = document.querySelector('.tree');
    if (!tree) {
        return; // root missing or empty: the page shows a message instead
    }
    const scroller = document.querySelector('.folder-scroll-inner');
    const filterInput = document.querySelector('.folder-filter');
    const emptyMessage = document.querySelector('.folder-empty');
    const expanded = new Set(state.expanded);

    // Children are added after load, so always read the current items
    const allItems = () => Array.from(tree.querySelectorAll('li.tree-item'));
    const isGroup = li => li.dataset.kind === 'group';
    const isExpandable = li => li.hasAttribute('aria-expanded');
    const isExpanded = li => li.getAttribute('aria-expanded') === 'true';
    const itemOf = el => el && el.closest('li.tree-item');
    const rowOf = li => li.querySelector(':scope > .tree-row');
    const parentItem = li => li.parentElement.closest('li.tree-item');
    const visibleRows = () => Array.from(tree.querySelectorAll('.tree-row')).filter(r => r.offsetParent !== null);

    function contextOf(li) {
        return { projectUri: li.dataset.uri, projectKind: 'folder', projectName: li.dataset.name, folderPath: li.dataset.path };
    }

    function open(li, newWindow) {
        app.post('open', { ctx: contextOf(li), newWindow });
    }

    /** Open-project highlight and right-click menu context; refreshed when pins or windows change. */
    function updateRows(items) {
        const pinned = new Set(app.projects.filter(p => p.pinned).map(p => p.uri));
        for (const li of items || allItems()) {
            const isOpen = app.openKeys.has(li.dataset.key);
            rowOf(li).classList.toggle('is-open', isOpen);
            rowOf(li).querySelector('.tree-open').textContent = isOpen ? app.data.messages.open : '';
            rowOf(li).setAttribute('data-vscode-context', JSON.stringify(Object.assign({
                webviewSection: 'project',
                pinned: pinned.has(li.dataset.uri),
                canReveal: true,
                canSetIcon: true,
                hasCustomIcon: li.dataset.customIcon === 'true'
            }, contextOf(li))));
        }
    }

    function setExpanded(li, value) {
        if (!isExpandable(li)) { return; }
        li.setAttribute('aria-expanded', String(value));
        value ? expanded.add(li.dataset.path) : expanded.delete(li.dataset.path);
        state.expanded = Array.from(expanded);
        app.save();
        if (value && li.dataset.lazy === 'true' && !li.dataset.loaded && !li.classList.contains('loading')) {
            li.classList.add('loading');
            app.post('listFolder', { path: li.dataset.path });
        }
    }

    function toggle(li) {
        setExpanded(li, !isExpanded(li));
    }

    /** Re-opens whatever was expanded last time, including folders that load on demand. */
    function restoreExpanded(items) {
        items.forEach(li => {
            if (isExpandable(li) && expanded.has(li.dataset.path)) { setExpanded(li, true); }
        });
    }

    function focusRow(row) {
        if (!row) { return; }
        tree.querySelectorAll('.tree-row[tabindex="0"]').forEach(r => { r.tabIndex = -1; });
        row.tabIndex = 0;
        row.focus();
    }

    /** Shows matches, their ancestors (forced open) and their contents. Covers loaded folders only. */
    function applyFilter(text) {
        const query = text.trim().toLowerCase();
        const items = allItems();
        tree.classList.toggle('filtering', query !== '');
        items.forEach(li => li.classList.remove('f-show', 'f-ancestor', 'f-match'));

        let matchCount = 0;
        if (query) {
            for (const li of items) {
                if (!li.dataset.name.toLowerCase().includes(query)) { continue; }
                matchCount++;
                li.classList.add('f-show', 'f-match');
                li.querySelectorAll('li.tree-item').forEach(d => d.classList.add('f-show'));
                for (let p = parentItem(li); p; p = parentItem(p)) {
                    p.classList.add('f-show', 'f-ancestor');
                }
            }
        }
        if (emptyMessage) { emptyMessage.hidden = !query || matchCount > 0; }
        state.filter = text;
        app.save();
    }

    // Children of a project or subfolder, rendered by the extension
    window.addEventListener('message', e => {
        if (!e.data || e.data.type !== 'folder') { return; }
        const li = allItems().find(item => item.dataset.path === e.data.path);
        if (!li) { return; }
        li.classList.remove('loading');
        li.dataset.loaded = 'true';
        const list = li.querySelector(':scope > ul');
        list.innerHTML = e.data.html; // markup built and escaped by the extension
        if (!e.data.html) {
            li.removeAttribute('aria-expanded'); // nothing inside after all: drop the arrow
            rowOf(li).querySelector('.chevron').replaceChildren();
        }
        const added = Array.from(list.querySelectorAll('li.tree-item'));
        updateRows(added);
        restoreExpanded(added);
        if (state.filter) { applyFilter(state.filter); }
    });

    // Restore state from before the webview was last torn down
    restoreExpanded(allItems());
    filterInput.value = state.filter || '';
    applyFilter(filterInput.value);
    updateRows();
    const firstRow = tree.querySelector('.tree-row');
    if (firstRow) { firstRow.tabIndex = 0; }
    scroller.scrollTop = state.scroll || 0;

    document.addEventListener('startpage:projects', () => updateRows());
    scroller.addEventListener('scroll', () => { state.scroll = scroller.scrollTop; app.save(); }, { passive: true });

    tree.addEventListener('click', e => {
        const li = itemOf(e.target);
        if (!li) { return; }
        focusRow(rowOf(li));
        if (app.isNewWindowClick(e)) {
            open(li, true);
        } else if (e.detail !== 1) {
            return; // second click of a double-click: handled by dblclick
        } else if (isGroup(li) || e.target.closest('.chevron')) {
            toggle(li);
        } else {
            open(li, false);
        }
    });
    tree.addEventListener('dblclick', e => {
        const li = itemOf(e.target);
        if (li && isGroup(li) && !app.isNewWindowClick(e)) {
            open(li, false);
        }
    });
    tree.addEventListener('auxclick', e => {
        const li = itemOf(e.target);
        if (li && app.isNewWindowMiddleClick(e)) { open(li, true); }
    });

    tree.addEventListener('keydown', e => {
        const li = itemOf(e.target);
        if (!li || e.altKey) { return; }
        const rows = visibleRows();
        const index = rows.indexOf(rowOf(li));

        switch (e.key) {
            case 'ArrowDown': focusRow(rows[index + 1]); break;
            case 'ArrowUp': index === 0 ? filterInput.focus() : focusRow(rows[index - 1]); break;
            case 'ArrowRight':
                if (isExpandable(li) && !isExpanded(li)) { setExpanded(li, true); } else { focusRow(rows[index + 1]); }
                break;
            case 'ArrowLeft':
                if (isExpanded(li)) { setExpanded(li, false); } else if (parentItem(li)) { focusRow(rowOf(parentItem(li))); }
                break;
            case 'Home': focusRow(rows[0]); break;
            case 'End': focusRow(rows[rows.length - 1]); break;
            case 'Enter':
                // Same as a click: a project opens, a group toggles (Shift+Enter opens the group)
                if (e.ctrlKey || e.metaKey) { open(li, true); }
                else if (!isGroup(li) || e.shiftKey) { open(li, false); }
                else { toggle(li); }
                break;
            case ' ': toggle(li); break;
            case 'p':
            case 'P':
                if (e.ctrlKey || e.metaKey) { return; }
                app.post('togglePin', { ctx: contextOf(li) });
                break;
            default: return;
        }
        e.preventDefault();
    });

    filterInput.addEventListener('input', () => applyFilter(filterInput.value));
    filterInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
            // Open the first matching project; a lone matching group expands instead
            const matches = allItems().filter(li => li.classList.contains('f-match'));
            const target = matches.find(li => !isGroup(li)) || matches[0];
            if (!target) { return; }
            e.preventDefault();
            if (isGroup(target) && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
                setExpanded(target, true);
                focusRow(rowOf(target));
            } else {
                open(target, e.ctrlKey || e.metaKey);
            }
        } else if (e.key === 'Escape') {
            filterInput.value = '';
            applyFilter('');
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusRow(visibleRows()[0]);
        }
    });
})();
