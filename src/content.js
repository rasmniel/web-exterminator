// Listen for clicks on the extension badge.
chrome.runtime.onMessage.addListener((request, sender, reply) => {
    const {action, payload} = request;

    switch (action) {
        case 'script':
            const script = document.createElement('script');
            script.src = payload;
            const target = document.head || document.documentElement;
            target.appendChild(script);
            reply(true);
            return;

        case 'reload':
            location.reload();
            reply(true);
            return;
    }

    reply(false);
});
