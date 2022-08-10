// Import chrome APIs.
const {runtime, scripting, tabs, storage, action, webNavigation} = chrome;

const withSignal = (url, callback) => {
    // Deduce a key from the current url to be unique for that given hostname.
    // I.e. "www.host.com" - agnostic of protocol and navigational state.
    let key = url.replace(/https?:\/\//, '').replace(/\/.+/, '').replace(/\/$/, '');
    if (key.match(/\./g).length > 1) {
        const parts = key.split('.');
        const n = parts.length;
        key = parts[n - 2] + '.' + parts[n - 1]
    }
    // Get the about signal from the sync storage and callback.
    storage.sync.get([key], (result) => callback(result[key], key));
};

const updateBadge = (signal) => {
    action.setBadgeText({text: signal ? '✕' : '✓'});
    action.setBadgeBackgroundColor({color: signal ? '#C44B19' : '#3B8513'});
};

const initializeExterminator = ({tabId, frameId, url}) => {
    // Interact only with the main window frame.
    if (frameId !== 0) return;

    withSignal(url, (signal) => {
        updateBadge(signal);

        // Execute the content script immediately.
        scripting.executeScript({
            injectImmediately: true,
            files: ['src/content.js'],
            target: {tabId},
        }, () => {
            // The script injection accepts an abort signal.
            if (!signal) injectScript(tabId);
        });
    });
};

const injectScript = (tabId) => tabs.sendMessage(tabId, {
    action: 'script',
    payload: runtime.getURL('src/exterminator.js'),
}, (response) => {
    const error = runtime.lastError;
    if (error) console.log('chrome.runtime.lastError =', error);
    else console.log('Scripts successfully injected!', response);
});

const toggleScript = (tab) => withSignal(tab.url, (signal, key) => {
    storage.sync.set({[key]: signal ? null : 'abort'});
    tabs.sendMessage(tab.id, {action: 'reload'});
});

const reloadBadge = (activeInfo) =>
    tabs.get(activeInfo.tabId, (tab) => withSignal(tab.url, updateBadge));

// Run script injection when a navigation action has been committed.
// This is the best way to inject scripts before any other web-related content loads.
webNavigation.onCommitted.addListener(initializeExterminator);

// Add handler for clicking the badge.
action.onClicked.addListener(toggleScript);

// Add listener to update badge on tab change.
tabs.onActivated.addListener(reloadBadge);