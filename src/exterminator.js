(() => {
    /**
     * Set an interval that runs for a while to complete a specific async task in an attempt at beating any race conditions.
     * Ends after an arbitrary duration to avoid impacting performance.
     *
     * @param {function} fn - callback to fire on an interval.
     * @param {number} time - duration between intervals.
     * @param {number} bounds - number of iterations before terminating. Pass -1 for infinite iterations without termination.
     * @param {function} callback - callback which is fired when the bound is reached.
     */
    const onBoundedInterval = (fn, time = 100, bounds = 100, callback = null) => {
        let i = 0;
        const interval = setInterval(() => {
            if (bounds >= 0 && i++ >= bounds) {
                clearInterval(interval);
                if (callback) callback()
            } else fn(interval);
        }, time);
        return interval;
    };

    /**
     * Fire a callback when the given selector is ready.
     * Uses an interval, which is unregistered when the callback fires.
     *
     * @param {string} selector - selector to look for.
     * @param {function} fn - callback to fire when the given selector is ready.
     */
    const onSelectorReady = (selector, fn) => {
        onBoundedInterval((interval) => {
            const elements = document.querySelectorAll(selector);
            if (!elements.length) return;
            fn(elements);
            clearInterval(interval);
        });
    };

    /**
     * Add a capturing event blocker to the target element's given event handler.
     * In order to ensure success in blocking it must be added before other events of the same type.
     *
     * @param {HTMLElement} target - element to block event of.
     * @param {string} event - type of event to block
     */
    const addEventBlocker = (target, event) => target.addEventListener(event, (e) => {
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
    }, true);

    /**
     * Attempt to block all event handlers bound to passive mouse events, such as pop-ups displayed when moving the mouse in a specific way.
     * In order for this function to work efficiently, it should be called as the very first thing on document start,
     * before any website-specific javascript loads, or race conditions may be introduced, potentially allowing events to take precedence.
     */
    const disablePassiveMouseEvents = () => {
        // NOTE: May add "mousemove" with (e.buttons == 0) to avoid blocking text selection. Otherwise, "mousemove" cannot be included.
        const events = ['mouseenter', 'mouseleave'];
        const targets = [window, document, document.documentElement];
        // Assign blocking handler to all targets.
        targets.forEach((target) => events.forEach((event) => addEventBlocker(target, event)));
        // Include document.body as soon as it exists.
        onSelectorReady('body', () => events.forEach((event) => addEventBlocker(document.body, event)));
    };

    /**
     * Attempt to block all timeouts that have been or will be started.
     *
     * @param {number} threshold - delay threshold for allowed timeouts. Default threshold is 1s as these timeouts are usually benign.
     * @param {number} downtime - the time to wait before reinstating the setTimeout function.
     * @param {number} approxTimeoutCount - an approximation (overestimation) of the number of timeouts that exist.
     */
    const blockTimeouts = (threshold = 1000, downtime = 3000, approxTimeoutCount = 100) => {
        // Replace the setTimeout function.
        const setTimeoutFn = window.setTimeout;
        window.setTimeout = function () {
            let [fn, delay] = arguments;
            // Allow timeouts shorter than or equal to a threshold. These are usually ben
            // However, some timeouts of 100ms and less may misbehave and are disabled permanently.
            if (typeof fn === 'function' && delay > 100 && delay <= threshold)
                setTimeoutFn(fn, delay);
        };

        // Remove approximately all timeouts.
        for (let i = 0; i < approxTimeoutCount; i++) clearTimeout(i);

        // Reinstate window.setTimeout() after a while.
        setTimeoutFn(() => {
            window.setTimeout = setTimeoutFn;
        }, downtime);
    };

    /**
     * Remove all the given elements.
     * Note that this function does not consider the temporal aspect
     * of DOM manipulation, so it should be called inside a ready-handler.
     *
     * @param {array} elements - list of elements to remove.
     */
    const removeOverlays = (elements) => {
        if (!elements) return;
        elements = elements.length ? elements : [elements];
        elements.forEach((element) =>
            element.parentNode.removeChild(element));
    };

    /**
     * Remove the given classes from the given elements on a bounded interval to ensure persistent success.
     */
    const sanitizeWrapper = (classes, elements = [document.documentElement, document.body]) =>
        onBoundedInterval(() => elements.forEach((e) => classes.forEach((c) => e.classList.remove(c))));

    /**
     * Clear all cookies for the given site.
     * May reload after clearing to serve a fresh version of the site.
     */
    const clearCookies = () => {
        const cookies = document.cookie.split(';');
        const expiry = new Date(0);
        cookies.forEach((c) => document.cookie = c.replace(/.+=$/, '') + '=;expires=' + expiry);
    };

    const
        /**
         * Wrapper classes to remove from the <body> and <html> tags.
         */
        wrapperClasses = [
            'no-scroll',
            'noScroll',
        ],

        /**
         * Offending overlays to remove from the DOM upon discovery.
         */
        overlayClasses = [
            '#cookie-information-template-wrapper',
            '#onetrust-consent-sdk',
            '.qc-cmp2-container',
            '.js-consent-banner',
            '#cookiescript_injected',
            '.cookie-notice-portal',
            '.cookies-notice',
            '#catapult-cookie-bar',
            '#CybotCookiebotDialog',
            '.cookieBannerContainer',
            '.truste_overlay',
            '#consent',
            '.truste_box_overlay',
            '#gdpr-single-choice-overlay',
            '#truste-consent-track',
        ];

    // Always disable passive mouse events for all websites.
    disablePassiveMouseEvents();
    // Always block timeouts.
    blockTimeouts();

    // If an overlay is detected, perform extermination.
    overlayClasses.forEach((overlay) => onSelectorReady(overlay, (elements) => {
        if (!elements) return;
        // Remove the offending element.
        removeOverlays(elements);
        // Remove all cookies.
        clearCookies();
        // Remove input-blocking classes from the document wrappers.
        sanitizeWrapper(wrapperClasses);
    }));
})();
