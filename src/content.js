chrome.runtime.onMessage.addListener((request, sender, reply) => {
    const {action, payload} = request;

    switch (action) {
        case 'script':
            // Inject the exterminator script.
            const script = document.createElement('script');
            script.src = payload;
            const target = document.head || document.documentElement;
            target.appendChild(script);
            reply(true);
            return;

        case 'reload':
            // Reload the page when clicking on the extension badge to enable/disable the exterminator.
            location.reload();
            reply(true);
            return;
    }

    reply(false);
});
