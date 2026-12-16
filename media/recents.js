// Recent projects: a configurable grid (3 columns of 7 by default) with search, sort, paging, pins, notes and keyboard control.
(function () {
    'use strict';

    const L = window.StartPageList;
    const app = window.StartPage;
    const { state } = app;
    const messages = app.data.messages;
    const gridSize = L.parseGridSize(app.data.gridSize);
    const COLUMNS = gridSize.columns;
    let perPage = COLUMNS * gridSize.rows; // changes in "auto" mode as the window resizes

    const MIN_CARD_HEIGHT = 112; // fits name, path, note and a row of badges
    const GRID_GAP = 12;         // keep in step with .projects-grid gap in welcome.css

    const grid = document.querySelector('.projects-grid');
    const recentSection = document.querySelector('.recent-projects');
    const foldersSection = document.querySelector('.folders');
    // CSSOM, not a style attribute: the page's CSP blocks inline style attributes
    grid.style.setProperty('--columns', String(COLUMNS));
    const search = document.querySelector('.recent-search');
    const sortSelect = document.querySelector('.recent-sort');
    const empty = document.querySelector('.no-projects');
    const count = document.querySelector('.recent-count');
    const pager = document.querySelector('.pager');
    const pagerLabel = document.querySelector('.pager-label');
    const [prevButton, nextButton] = document.querySelectorAll('.pager-button');

    let sort = app.data.sort;
    let filters = app.data.filters; // { hideMissing, pinnedOnly }, the projectsStartPage.recent.* settings
    let arranged = []; // all matches, in display order
    let visible = [];  // the current page
    let lastFocusIndex = 0;
    let reorderPending = false;
    let reorderFocusUri;
    let positionEditor; // { input, key, stale } while a pin's new position is being typed

    const FOLDER_SVG = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V9C21 7.89543 20.1046 7 19 7H12L10 5H5C3.89543 5 3 5.89543 3 7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const PIN_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M9.5 1.5L14.5 6.5L11 8L8 11L8.5 13.5L2.5 7.5L5 8L8 5L9.5 1.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M5 11L1.5 14.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
    const NEW_WINDOW_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="1.5" y="4.5" width="10" height="10" rx="1" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.5H14.5V8M14.5 1.5L8 8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const EARLIER_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8L10 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const LATER_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M6 3L11 8L6 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    search.value = state.query;
    sortSelect.value = sort;
    const filterButtons = Array.from(document.querySelectorAll('.filter-button'));

    function showFilters() {
        filterButtons.forEach(button => button.setAttribute('aria-pressed', String(!!filters[button.dataset.filter])));
    }

    /** The fields the extension needs to act on a project (see ProjectContext in commands.ts). */
    function contextOf(p) {
        return { projectUri: p.uri, projectKind: p.kind, projectName: p.name, folderPath: p.folderPath, missing: p.missing };
    }

    function menuContext(p) {
        const local = !!p.folderPath && !p.missing;
        return JSON.stringify(Object.assign({
            webviewSection: 'project',
            inRecents: true,
            pinned: p.pinned,
            canReveal: local,
            canSetIcon: local,
            hasCustomIcon: p.hasCustomIcon
        }, contextOf(p)));
    }

    function open(p, newWindow) {
        app.post('open', { ctx: contextOf(p), newWindow });
    }

    function element(tag, className, text) {
        const el = document.createElement(tag);
        if (className) { el.className = className; }
        if (text !== undefined) { el.textContent = text; } // textContent: names and notes are never parsed as HTML
        return el;
    }

    function iconElement(icon) {
        const box = element('div', 'project-icon');
        if (icon.kind === 'image') {
            const img = element('img');
            img.src = icon.src;
            img.alt = '';
            box.append(img);
        } else if (icon.kind === 'text') {
            box.append(element('span', 'icon-text', icon.text));
        } else {
            box.innerHTML = FOLDER_SVG; // constant markup, no user data
        }
        return box;
    }

    function card(p, index) {
        const el = element('div', 'project-card');
        el.classList.toggle('is-missing', p.missing);
        el.classList.toggle('is-pinned', p.pinned);
        el.classList.toggle('is-open', p.isOpen);
        if (p.color) { el.classList.add('color-' + p.color); }
        el.setAttribute('role', 'listitem');
        el.tabIndex = -1;
        el.dataset.uri = p.uri;
        el.title = (p.remote ? p.remote + '  ' : '') + p.location;
        el.setAttribute('data-vscode-context', menuContext(p));

        // Numbered across all pages, not from 1 on each page
        const key = element('button', 'card-key', String(state.page * perPage + index + 1));
        key.title = positionLabel(p);
        key.setAttribute('aria-label', key.title);
        key.tabIndex = -1;
        key.disabled = reorderPending;
        el.append(key);
        el.append(iconElement(p.icon));

        const info = element('div', 'project-info');
        const nameRow = element('div', 'project-name-row');
        nameRow.append(element('span', 'project-name', p.name));
        if (p.isOpen) { nameRow.append(element('span', 'badge badge-open', messages.open)); }
        info.append(nameRow);
        info.append(element('div', 'project-path', p.location));
        if (p.note) { info.append(element('div', 'project-note', p.note)); }

        const badges = element('div', 'badges');
        if (p.missing) { badges.append(element('span', 'badge badge-missing', messages.missing)); }
        if (p.kind === 'workspace') { badges.append(element('span', 'badge', messages.workspace)); }
        if (p.remote) { badges.append(element('span', 'badge badge-remote', p.remote)); }
        if (badges.childElementCount) { info.append(badges); }
        el.append(info);

        const buttons = element('div', 'card-buttons');
        if (p.pinned) {
            const pins = L.pinnedUris(app.projects, sort);
            const pinIndex = pins.indexOf(p.uri);
            const earlier = cardButton('card-move-earlier', EARLIER_SVG, messages.movePinEarlier);
            const later = cardButton('card-move-later', LATER_SVG, messages.movePinLater);
            earlier.disabled = reorderPending || pinIndex === 0;
            later.disabled = reorderPending || pinIndex === pins.length - 1;
            buttons.append(earlier, later);
        }
        if (app.showNewWindowButton && !p.missing) {
            buttons.append(cardButton('card-new-window', NEW_WINDOW_SVG, messages.openInNewWindow));
        }
        const pin = cardButton('card-pin', PIN_SVG, p.pinned ? messages.unpin : messages.pin);
        pin.setAttribute('aria-pressed', String(p.pinned));
        buttons.append(pin);
        el.append(buttons);
        return el;
    }

    function cardButton(className, svg, label) {
        const button = element('button', 'card-button ' + className);
        button.innerHTML = svg; // constant markup, no user data
        button.title = label;
        button.setAttribute('aria-label', label);
        button.tabIndex = -1; // until its card is the active one, see setActiveCard
        return button;
    }

    function render() {
        const focusWasInGrid = grid.contains(document.activeElement);
        positionEditor = undefined; // its card is about to be replaced

        arranged = L.arrange(app.projects, { query: state.query, sort, ...filters });
        state.page = L.clampPage(state.page, arranged.length, perPage);
        visible = L.pageOf(arranged, state.page, perPage);
        const wasEmpty = grid.hidden;
        grid.replaceChildren(...visible.map(card));
        grid.hidden = visible.length === 0; // its reserved height would push the message off the screen

        const searching = state.query.trim() !== '';
        const filtering = searching || arranged.length < app.projects.length;
        empty.hidden = arranged.length > 0;
        empty.textContent = app.projects.length === 0 ? messages.noRecentProjects
            : searching ? messages.noSearchResults : messages.allFiltered;
        count.textContent = filtering
            ? messages.filteredProjects.replace('{0}', arranged.length).replace('{1}', app.projects.length)
            : (arranged.length === 1 ? messages.projectSingular : messages.projectPlural).replace('{0}', arranged.length);

        const pages = L.pageCount(arranged.length, perPage);
        pager.hidden = pages === 1;
        pagerLabel.textContent = `${state.page + 1} / ${pages}`;
        prevButton.disabled = state.page === 0;
        nextButton.disabled = state.page === pages - 1;

        // Roving tabindex: one card is in the Tab order, arrows move between the rest
        const cards = cardElements();
        let target = cards.find(c => c.dataset.uri === state.focusUri);
        if (!target && cards.length) {
            target = cards[Math.min(lastFocusIndex, cards.length - 1)];
        }
        if (target) {
            setActiveCard(target);
            if (focusWasInGrid) { target.focus(); }
        }
        app.save();
        if (wasEmpty && !grid.hidden) { layoutRows(); } // not measured while hidden
    }

    function cardElements() {
        return Array.from(grid.querySelectorAll('.project-card'));
    }

    /** Only the active card and its buttons are in the Tab order. */
    function setActiveCard(active) {
        cardElements().forEach(cardEl => {
            const tabIndex = cardEl === active ? 0 : -1;
            cardEl.tabIndex = tabIndex;
            cardEl.querySelectorAll('button').forEach(button => { button.tabIndex = tabIndex; });
        });
    }

    function projectOf(el) {
        const cardEl = el && el.closest('.project-card');
        return cardEl ? visible.find(p => p.uri === cardEl.dataset.uri) : undefined;
    }

    function goToPage(page, focusIndex) {
        const pages = L.pageCount(arranged.length, perPage);
        if (page < 0 || page >= pages) {
            return false;
        }
        state.page = page;
        render();
        const cards = cardElements();
        const target = cards[focusIndex === 'last' ? cards.length - 1 : Math.min(focusIndex, cards.length - 1)];
        if (target) { target.focus(); }
        return true;
    }

    function focusCard(index) {
        const cards = cardElements();
        if (index >= cards.length) { return goToPage(state.page + 1, 0); }
        if (index < 0) { return goToPage(state.page - 1, 'last'); }
        cards[index].focus();
        return true;
    }

    /** Same column one row down; from a short last row go to the last card; from the last row, next page. */
    function moveDown(index) {
        const below = index + COLUMNS;
        const lastIndex = visible.length - 1;
        if (below <= lastIndex) {
            focusCard(below);
        } else if (Math.floor(index / COLUMNS) < Math.floor(lastIndex / COLUMNS)) {
            focusCard(lastIndex);
        } else {
            goToPage(state.page + 1, index % COLUMNS);
        }
    }

    function movePin(p, direction) {
        reorder(p, L.movePin(app.projects, sort, p.uri, direction));
    }

    function reorder(p, uris) {
        if (!uris || reorderPending) { return; }
        reorderPending = true;
        reorderFocusUri = grid.contains(document.activeElement) && state.focusUri === p.uri ? p.uri : undefined;
        // ctx only for a new pin: on a card unpinned meanwhile, the order is refused, not pinned again
        app.post('reorderPins', { uris, ctx: p.pinned ? undefined : contextOf(p) });
        render();
    }

    function positionLabel(p) {
        const pins = L.pinnedUris(app.projects, sort).length;
        return p.pinned ? messages.pinPosition.replace('{0}', pins) : messages.pinAtPosition.replace('{0}', pins + 1);
    }

    /**
     * Turns a card's number into a field. It holds the rank among the pins, which differs from
     * the number on the card during a search. Empty when not pinned yet:
     * typing a position then pins the project there.
     */
    function editPosition(p) {
        const cardEl = cardElements()[visible.indexOf(p)];
        if (reorderPending || positionEditor || !cardEl) { return; }
        const key = cardEl.querySelector('.card-key');
        const input = element('input', 'card-position');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.maxLength = 4;
        input.value = p.pinned ? String(L.pinnedUris(app.projects, sort).indexOf(p.uri) + 1) : '';
        input.title = positionLabel(p);
        input.setAttribute('aria-label', input.title);

        // The card and the page have their own clicks and keys (open, 1-9, arrows...)
        ['click', 'auxclick', 'keydown'].forEach(type => input.addEventListener(type, e => e.stopPropagation()));
        input.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== 'Escape') { return; }
            e.preventDefault();
            const text = input.value.trim();
            closePositionEditor();
            cardEl.focus();
            if (e.key === 'Enter' && /^\d+$/.test(text)) {
                reorder(p, L.movePinTo(app.projects, sort, p.uri, Number(text)));
            }
        });
        input.addEventListener('blur', closePositionEditor);

        positionEditor = { input, key, stale: false };
        key.replaceWith(input);
        input.focus();
        input.select();
    }

    function closePositionEditor() {
        if (!positionEditor) { return; }
        const { input, key, stale } = positionEditor;
        positionEditor = undefined; // first: removing the field fires blur again
        input.replaceWith(key);
        if (stale) { setTimeout(render); } // once the focus has settled
    }

    // Mouse
    grid.addEventListener('click', e => {
        const p = projectOf(e.target);
        if (!p || e.detail > 1) { return; } // ignore the second click of a double-click
        if (e.target.closest('.card-pin')) {
            app.post('togglePin', { ctx: contextOf(p) });
            return;
        }
        if (e.target.closest('.card-move-earlier, .card-move-later')) {
            movePin(p, e.target.closest('.card-move-earlier') ? -1 : 1);
            return;
        }
        if (e.target.closest('.card-key')) {
            editPosition(p);
            return;
        }
        open(p, !!e.target.closest('.card-new-window') || app.isNewWindowClick(e));
    });
    grid.addEventListener('auxclick', e => {
        const p = projectOf(e.target);
        if (p && app.isNewWindowMiddleClick(e)) { open(p, true); }
    });

    // Focus tracking for roving tabindex and restoring focus after a re-render
    grid.addEventListener('focusin', e => {
        const cardEl = e.target.closest('.project-card');
        if (!cardEl) { return; }
        setActiveCard(cardEl);
        state.focusUri = cardEl.dataset.uri;
        lastFocusIndex = cardElements().indexOf(cardEl);
        app.save();
    });

    // Keys on a focused card
    grid.addEventListener('keydown', e => {
        const p = projectOf(e.target);
        if (!p) { return; }
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey &&
            (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            e.preventDefault();
            movePin(p, e.key === 'ArrowLeft' ? -1 : 1);
            return;
        }
        if (e.altKey) { return; }
        if (e.key === 'Enter' && e.target.closest('button')) { return; } // presses the button, not the card
        const index = visible.indexOf(p);
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

        switch (key) {
            case 'ArrowRight': focusCard(index + 1); break;
            case 'ArrowLeft': focusCard(index - 1); break;
            case 'ArrowDown': moveDown(index); break;
            case 'ArrowUp': index < COLUMNS ? search.focus() : focusCard(index - COLUMNS); break;
            case 'Home': focusCard(0); break;
            case 'End': focusCard(visible.length - 1); break;
            case 'PageDown': goToPage(state.page + 1, 0); break;
            case 'PageUp': goToPage(state.page - 1, 0); break;
            case 'Enter': open(p, e.ctrlKey || e.metaKey || e.shiftKey); break;
            case 'p': app.post('togglePin', { ctx: contextOf(p) }); break;
            case 'n': editPosition(p); break;
            case 't': app.post('editNote', { ctx: contextOf(p) }); break;
            case 'Delete':
                if (!p.missing) { return; }
                app.post('remove', { ctx: contextOf(p) });
                break;
            default: return;
        }
        e.preventDefault();
    });

    // Keys anywhere on the page (except while typing): "/" to search, 1-9 to open
    document.addEventListener('keydown', e => {
        if (app.isTyping(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) {
            return;
        }
        if (e.key === '/') {
            e.preventDefault();
            search.focus();
            search.select();
            return;
        }
        // e.code, not e.key: Shift+1 gives "!" (or another symbol on non-US layouts)
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        // The number on the card, whatever the current page
        if (digit && arranged[digit[1] - 1]) {
            e.preventDefault();
            open(arranged[digit[1] - 1], e.shiftKey);
        }
    });

    // Search box
    search.addEventListener('input', () => {
        state.query = search.value;
        state.page = 0;
        render();
    });
    search.addEventListener('keydown', e => {
        if (e.key === 'Enter' && arranged[0]) {
            e.preventDefault();
            open(arranged[0], e.ctrlKey || e.metaKey || e.shiftKey);
        } else if (e.key === 'Escape') {
            if (search.value) {
                search.value = '';
                search.dispatchEvent(new Event('input'));
            } else {
                search.blur();
            }
        } else if (e.key === 'ArrowDown' && visible.length) {
            e.preventDefault();
            cardElements()[0].focus();
        }
    });

    sortSelect.addEventListener('change', () => {
        sort = sortSelect.value;
        state.page = 0;
        app.post('setSort', { sort });
        render();
    });
    filterButtons.forEach(button => button.addEventListener('click', () => {
        const filter = button.dataset.filter;
        filters = { ...filters, [filter]: !filters[filter] };
        state.page = 0;
        showFilters();
        app.post('setFilter', { filter, on: filters[filter] });
        render();
    }));

    prevButton.addEventListener('click', () => { state.page--; render(); });
    nextButton.addEventListener('click', () => { state.page++; render(); });

    // Fresh data after pin/note/remove or a filter change, without reloading the page
    window.addEventListener('message', e => {
        if (e.data && e.data.type === 'projects') {
            filters = e.data.filters;
            showFilters();
            app.setProjects(e.data.projects, e.data.openKeys);
            if (e.data.reorderComplete) {
                reorderPending = false;
                if (reorderFocusUri && grid.contains(document.activeElement)) {
                    const index = L.arrange(app.projects, { query: state.query, sort, ...filters })
                        .findIndex(project => project.uri === reorderFocusUri);
                    if (index >= 0) { state.page = Math.floor(index / perPage); }
                }
                reorderFocusUri = undefined;
            }
            if (positionEditor) {
                positionEditor.stale = true; // drawing now would discard the number being typed
            } else {
                render();
            }
        }
    });

    /**
     * "Nxauto": as many rows as fit beside the explorer, stretched to fill its height exactly,
     * so both columns end on the same line. When the columns stack (narrow window) there is
     * nothing to match, so the grid falls back to its default rows.
     */
    function fitRows() {
        if (grid.hidden) { return; }
        const stacked = recentSection.offsetTop !== foldersSection.offsetTop;
        let rows = gridSize.rows;
        if (stacked) {
            grid.classList.remove('fitted');
            grid.style.removeProperty('height');
        } else {
            // Collapse the grid first: a tall grid stretches the shared row, and with it the
            // explorer, which would then measure as tall as the grid instead of its own height.
            grid.style.height = '0px';
            const chrome = recentSection.getBoundingClientRect().height; // header and footer only
            const height = foldersSection.getBoundingClientRect().height - chrome;
            rows = L.rowsThatFit(height, MIN_CARD_HEIGHT, GRID_GAP);
            grid.classList.add('fitted');
            grid.style.height = `${Math.max(height, MIN_CARD_HEIGHT)}px`;
        }
        grid.style.setProperty('--rows', String(rows));

        const next = COLUMNS * rows;
        if (next !== perPage) {
            state.page = L.pageAfterResize(state.page, perPage, next);
            perPage = next;
            render();
        }
    }

    /**
     * A fixed number of rows with layout.recentAlign "fill": the cards stretch to the explorer's
     * height. Only a minimum, so on a low window the rows keep a readable height and the page scrolls.
     */
    function fillRows() {
        if (grid.hidden) { return; }
        const stacked = recentSection.offsetTop !== foldersSection.offsetTop;
        grid.classList.toggle('filled', !stacked);
        grid.style.removeProperty('min-height');
        if (stacked) { return; }
        grid.style.setProperty('--rows', String(gridSize.rows));
        grid.style.height = '0px'; // collapsed while measuring, as in fitRows
        const height = foldersSection.getBoundingClientRect().height - recentSection.getBoundingClientRect().height;
        grid.style.removeProperty('height');
        grid.style.minHeight = `${Math.max(0, height)}px`;
    }

    function layoutRows() {
        if (gridSize.auto) {
            fitRows();
        } else if (app.fillHeight) {
            fillRows();
        }
    }

    showFilters();
    render();
    // welcome.js sends this on load and on resize, after it has sized the explorer
    document.addEventListener('startpage:layout', layoutRows);
})();
