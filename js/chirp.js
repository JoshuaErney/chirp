/*! Chirp | MIT License | https://github.com/JoshuaErney/chirp */
(() => {
    'use strict';

    const EXIT_DURATION = 300; // Must match the chirp-fade-out duration in chirp.css
    const MAX_TIMEOUT = 2 ** 31 - 1; // Longest delay setTimeout supports
    const POSITIONS = ['top-right', 'top-center', 'top-left', 'bottom-right', 'bottom-center', 'bottom-left'];

    const ICONS = {
        success: '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clip-rule="evenodd"/></svg>',
        error: '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clip-rule="evenodd"/></svg>',
        warning: '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"/></svg>',
        info: '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clip-rule="evenodd"/></svg>',
        loading: '<svg class="chirp-spinner" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle opacity="0.25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/><path opacity="0.75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>',
        close: '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>',
    };

    const toasters = new Map(); // position -> { region, rack }
    const toasts = new Map(); // toast ID -> state, oldest first
    const liveRegions = {}; // Only used where ariaNotify() is missing
    let lastId = 0;
    let returnFocus = null; // Element focused before focus entered a toast

    /* ---------- Helpers ---------- */

    const el = (tag, className, attrs = {}) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
        return node;
    };

    const hasContent = value => value !== undefined && value !== null && value !== false && value !== '';

    // Runs a user callback. Errors still reach window.onerror and the console,
    // but can't leave a toast half-created or half-removed.
    const run = (callback, ...args) => {
        if (typeof callback !== 'function') return;
        try {
            callback(...args);
        } catch (error) {
            queueMicrotask(() => { throw error; });
        }
    };

    // Versions before 3.0 parsed these fields as HTML, so point upgraders to customHTML
    const warnedFields = new Set();
    const setText = (node, text, field) => {
        node.textContent = text;
        if (warnedFields.has(field) || !/<\/?[a-z][^>]*>|&(#\d+|[a-z]+);/i.test(text)) return;
        warnedFields.add(field);
        console.warn(`Chirp: "${field}" looks like HTML, but it is shown as plain text. Use "customHTML" for trusted HTML.`);
    };

    const activeToasts = () => [...toasts.values()].filter(t => !t.closing && t.node.isConnected);

    /* ---------- Screen reader announcements ---------- */

    const announceInLiveRegion = (text, urgency) => {
        let region = liveRegions[urgency];
        if (!region?.isConnected) {
            region = liveRegions[urgency] = el('div', 'chirp-sr-only', { 'aria-live': urgency });
            document.body.appendChild(region);
        }
        // A live region must exist before its content changes, or nothing is announced
        setTimeout(() => {
            const entry = el('div');
            entry.textContent = text;
            region.appendChild(entry);
            setTimeout(() => entry.remove(), 5000);
        }, 100);
    };

    const announce = (text, urgent = false) => {
        if (!text) return;
        if (typeof document.ariaNotify === 'function') {
            document.ariaNotify(text, { priority: urgent ? 'high' : 'normal' });
        } else {
            announceInLiveRegion(text, urgent ? 'assertive' : 'polite');
        }
    };

    const announceToast = t => {
        const { type, primaryButton, secondaryButton } = t.options;
        const parts = [...t.node.querySelectorAll('.chirp-title, .chirp-message')].map(n => n.textContent.trim());
        if (primaryButton || secondaryButton) parts.push(chirp.options.labels.actions);
        announce(parts.filter(Boolean).join('. '), type === 'error');
    };

    /* ---------- Timers ---------- */

    const startTimer = t => {
        clearTimeout(t.timer);
        t.startedAt = Date.now();
        if (t.closing || t.holds.size || !Number.isFinite(t.remaining)) return;
        t.timer = setTimeout(() => {
            run(t.options.onTimeout, t.node);
            close(t);
        }, Math.min(t.remaining, MAX_TIMEOUT));
    };

    const pause = (t, reason) => {
        if (!t.holds.size) {
            clearTimeout(t.timer);
            t.remaining -= Date.now() - t.startedAt;
        }
        t.holds.add(reason);
        t.node.classList.add('chirp-paused');
    };

    const resume = (t, reason) => {
        if (!t.holds.delete(reason) || t.holds.size) return;
        t.node.classList.remove('chirp-paused');
        startTimer(t);
    };

    /* ---------- Focus ---------- */

    // Keeps keyboard users in place when the toast holding focus goes away
    const releaseFocus = t => {
        const focused = document.activeElement;
        if (!t.node.contains(focused)) return;
        const next = focused.matches(':focus-visible')
            && activeToasts().map(other => other.node.querySelector('button, a[href]')).find(Boolean);
        (next || returnFocus)?.focus({ preventScroll: true });
    };

    /* ---------- Rendering ---------- */

    const getRack = location => {
        const position = POSITIONS.includes(location) ? location : POSITIONS[0];
        const existing = toasters.get(position);
        if (existing?.region.isConnected) return existing.rack;

        const region = el('div', 'chirp-toaster', {
            role: 'region',
            'aria-label': `${chirp.options.labels.region} (${position.replace('-', ' ')})`,
            'data-position': position,
            popover: 'manual',
        });
        const rack = el('ol', 'chirp-rack');
        region.appendChild(rack);
        region.addEventListener('focusin', e => {
            if (!e.relatedTarget?.closest?.('.chirp-toaster')) returnFocus = e.relatedTarget;
        });
        document.body.appendChild(region);
        // The top layer keeps toasts above everything. Older browsers use the CSS z-index.
        region.showPopover?.();
        toasters.set(position, { region, rack });
        return rack;
    };

    const renderButton = (t, button, className) => {
        const node = el('button', `chirp-button ${className}`, { type: 'button' });
        setText(node, button.text, 'button text');
        node.addEventListener('click', e => {
            e.stopPropagation();
            if (t.closing) return;
            run(button.onClick, e);
            if (!(button.keepOpen ?? !chirp.options.closeOnButtonClick)) close(t);
        });
        return node;
    };

    const setData = (node, name, value) => {
        if (value) node.dataset[name] = value;
        else delete node.dataset[name];
    };

    // Builds the toast's contents from its options, replacing whatever was there
    const render = t => {
        const { node, options } = t;
        const { title, message, customHTML, type, theme, icon, customIcon, dismissable, primaryButton, secondaryButton } = options;
        const focusedClass = node.contains(document.activeElement) ? document.activeElement.className : '';

        const duration = Number(options.duration ?? chirp.options.toastLife);
        t.duration = Number.isNaN(duration) ? Infinity : duration;

        node.replaceChildren();
        setData(node, 'type', type);
        setData(node, 'theme', theme);
        node.classList.toggle('chirp-dismissable', Boolean(dismissable));

        const iconHTML = icon && (customIcon || ICONS[type]);
        if (iconHTML) {
            const wrap = el('div', 'chirp-icon', { 'aria-hidden': 'true' });
            wrap.innerHTML = iconHTML;
            node.appendChild(wrap);
        }

        const body = el('div', 'chirp-body');
        const content = el('div', 'chirp-content', { id: `${t.id}-content` });
        if (hasContent(title)) {
            const titleNode = el('div', 'chirp-title');
            setText(titleNode, title, 'title');
            content.appendChild(titleNode);
        }
        if (hasContent(customHTML)) {
            const htmlNode = el('div', 'chirp-message');
            htmlNode.innerHTML = customHTML; // Documented as trusted HTML
            content.appendChild(htmlNode);
        }
        if (hasContent(message)) {
            const messageNode = el('div', 'chirp-message');
            setText(messageNode, message, 'message');
            content.appendChild(messageNode);
        }
        body.appendChild(content);

        if (primaryButton || secondaryButton) {
            const buttons = el('div', 'chirp-buttons');
            if (primaryButton) buttons.appendChild(renderButton(t, primaryButton, 'chirp-primary'));
            if (secondaryButton) buttons.appendChild(renderButton(t, secondaryButton, 'chirp-secondary'));
            body.appendChild(buttons);
        }
        node.appendChild(body);

        if (dismissable) {
            const closeButton = el('button', 'chirp-close', {
                type: 'button',
                'aria-label': chirp.options.labels.close,
                'aria-describedby': content.id,
            });
            closeButton.innerHTML = ICONS.close;
            closeButton.addEventListener('click', e => {
                e.stopPropagation();
                close(t);
            });
            node.appendChild(closeButton);
        }

        if (options.progress && Number.isFinite(t.duration)) {
            const bar = el('div', 'chirp-progress', { 'aria-hidden': 'true' });
            bar.style.animationDuration = `${t.duration}ms`;
            node.appendChild(bar);
        }

        // Rebuilding drops focus, so put it back on the matching control
        if (focusedClass) node.getElementsByClassName(focusedClass)[0]?.focus({ preventScroll: true });
        if (!node.contains(document.activeElement)) resume(t, 'focus');
        t.remaining = t.duration;
    };

    /* ---------- Removal ---------- */

    const beginClose = t => {
        t.closing = true;
        clearTimeout(t.timer);
        releaseFocus(t);
    };

    const remove = t => {
        const region = t.node.closest('.chirp-toaster');
        toasts.delete(t.id);
        t.node.remove();
        if (region && !region.querySelector('.chirptoast')) region.remove();
        t.onClosed.forEach(callback => run(callback, t.node));
        run(chirp.options.onDespawn, t.node);
    };

    const close = (t, onClosed) => {
        if (onClosed) t.onClosed.push(onClosed);
        if (t.closing) return;
        beginClose(t);
        t.node.classList.add('chirp-exit');
        setTimeout(() => remove(t), EXIT_DURATION);
    };

    // Makes room for a new toast. Toasts that never expire are waiting on the
    // user or a promise, so they're only evicted when nothing else is left.
    const evictOldest = () => {
        const limit = Math.max(1, chirp.options.maxToasts);
        for (let active = activeToasts(); active.length >= limit; active = activeToasts()) {
            const oldest = active.find(t => Number.isFinite(t.duration)) ?? active[0];
            beginClose(oldest);
            remove(oldest);
        }
    };

    /* ---------- Public API ---------- */

    const chirp = {
        options: {
            maxToasts: 5,
            toastLife: 5000,
            closeOnButtonClick: true, // Each button's keepOpen overrides this
            onToast: null, // Fired when any toast is created
            onDespawn: null, // Fired when any toast is removed
            labels: { // Text for assistive technology. Override to translate.
                region: 'Notifications',
                close: 'Close',
                actions: 'Actions available',
                cleared: 'All notifications cleared.',
            },
        },

        get currentToasts() {
            return activeToasts().length;
        },

        toast({ location, dedupe = false, onRender, ...options } = {}) {
            const dedupeKey = dedupe ? JSON.stringify([options.type, options.title ?? options.message]) : null;
            if (dedupeKey) {
                const existing = activeToasts().find(t => t.dedupeKey === dedupeKey);
                if (existing) {
                    chirp.update(existing.id, options);
                    return existing.id;
                }
            }

            evictOldest();

            const id = `chirpToast-${++lastId}`;
            const node = el('li', 'chirptoast', { id });
            const t = { id, node, options, dedupeKey, holds: new Set(), onClosed: [], closing: false };
            toasts.set(id, t);

            node.addEventListener('click', e => {
                if (t.closing) return;
                if (typeof t.options.onClick === 'function') {
                    e.stopPropagation();
                    run(t.options.onClick, e);
                }
                if (t.options.dismissable && !e.target.closest('a, button, input, select, textarea, label')) close(t);
            });
            node.addEventListener('keydown', e => {
                if (e.key !== 'Escape' || !t.options.dismissable) return;
                e.preventDefault();
                e.stopPropagation();
                close(t);
            });
            node.addEventListener('pointerenter', () => pause(t, 'hover'));
            node.addEventListener('pointerleave', () => resume(t, 'hover'));
            node.addEventListener('focusin', e => {
                if (e.target.matches(':focus-visible')) pause(t, 'focus');
            });
            node.addEventListener('focusout', e => {
                if (!node.contains(e.relatedTarget)) resume(t, 'focus');
            });

            render(t);
            getRack(location).appendChild(node);
            announceToast(t);
            startTimer(t);

            run(onRender, node);
            run(chirp.options.onToast, node);
            return id;
        },

        // Changes a visible toast and restarts its timer. Returns false if it's gone.
        update(toastId, { location, dedupe, onRender, ...changes } = {}) {
            const t = toasts.get(toastId);
            if (!t || t.closing) return false;
            Object.assign(t.options, changes);
            render(t);
            announceToast(t);
            startTimer(t);
            return true;
        },

        despawnToast(toastId, onClosed) {
            const t = toasts.get(toastId);
            if (t) close(t, onClosed);
        },

        clearAll() {
            const active = activeToasts();
            if (!active.length) return;
            active.forEach(t => close(t));
            announce(chirp.options.labels.cleared);
        },

        promise({ promise, loadingMessage, successMessage, errorMessage, location, theme, duration, dismissable = false, progress = false }) {
            const toastId = chirp.toast({
                message: loadingMessage || 'Loading...',
                location,
                theme,
                icon: true,
                customIcon: ICONS.loading,
                duration: Infinity, // Stay until the promise settles
            });

            const settle = (type, message, fallback, value) => {
                let text = message;
                if (typeof message === 'function') {
                    text = null;
                    run(() => { text = message(value); });
                }
                chirp.update(toastId, {
                    type, duration, dismissable, progress,
                    message: text || fallback,
                    customIcon: null,
                });
            };

            return Promise.resolve(promise).then(
                result => {
                    settle('success', successMessage, 'Operation successful', result);
                    return result;
                },
                error => {
                    settle('error', errorMessage, 'An error occurred', error);
                    throw error;
                }
            );
        },
    };

    if (typeof module === 'object' && module.exports) module.exports = chirp;
    else globalThis.chirp = chirp;
})();
