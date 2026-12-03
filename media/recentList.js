// Pure list logic for recent projects: search, sort, paging. No DOM, so it runs in the
// webview (as window.LaunchpadList) and in Node tests (via require).
(function (root) {
    'use strict';

    const DEFAULT_PER_PAGE = 9; // the default 3x3 grid

    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

    const COMPARERS = {
        'recent': (a, b) => a.recency - b.recency,
        'name-asc': (a, b) => collator.compare(a.name, b.name) || a.recency - b.recency,
        'name-desc': (a, b) => collator.compare(b.name, a.name) || a.recency - b.recency,
        'location': (a, b) => collator.compare(a.location, b.location) || collator.compare(a.name, b.name)
    };

    /** Every word of the query must appear in the name, location, remote label or note. */
    function matches(project, query) {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        if (words.length === 0) {
            return true;
        }
        const haystack = [project.name, project.location, project.remote, project.note]
            .filter(Boolean).join('\n').toLowerCase();
        return words.every(word => haystack.includes(word));
    }

    /** Filters, then sorts with pinned projects first; never mutates the input. */
    function arrange(projects, options) {
        const query = (options && options.query) || '';
        const compare = COMPARERS[options && options.sort] || COMPARERS.recent;
        return projects
            .filter(p => matches(p, query))
            .sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || compare(a, b));
    }

    function pageCount(total, perPage = DEFAULT_PER_PAGE) {
        return Math.max(1, Math.ceil(total / perPage));
    }

    function clampPage(page, total, perPage = DEFAULT_PER_PAGE) {
        return Math.min(Math.max(0, page | 0), pageCount(total, perPage) - 1);
    }

    function pageOf(list, page, perPage = DEFAULT_PER_PAGE) {
        const start = clampPage(page, list.length, perPage) * perPage;
        return list.slice(start, start + perPage);
    }

    /** "4x3" -> 4 columns, 3 rows; anything unreadable falls back to 3x3. */
    function parseGridSize(value) {
        const match = /^\s*(\d+)\s*x\s*(\d+)\s*$/i.exec(String(value || ''));
        const columns = match ? Number(match[1]) : 0;
        const rows = match ? Number(match[2]) : 0;
        return columns >= 1 && columns <= 8 && rows >= 1 && rows <= 12
            ? { columns, rows }
            : { columns: 3, rows: 3 };
    }

    const api = { DEFAULT_PER_PAGE, matches, arrange, pageCount, clampPage, pageOf, parseGridSize };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        root.LaunchpadList = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
