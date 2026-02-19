(function () {
    const SISWidget = {
        init: function (config) {
            const { tenant, containerId, theme = {} } = config;
            const container = document.getElementById(containerId);
            if (!container) {
                console.error("SISWidget: Container not found");
                return;
            }

            // Create iframe
            const iframe = document.createElement('iframe');
            const baseUrl = 'https://admissions.sis-platform.com'; // Change to localhost in dev
            iframe.src = `${baseUrl}/embed?tenant=${tenant}&primaryColor=${encodeURIComponent(theme.primaryColor || '')}`;
            iframe.style.width = '100%';
            iframe.style.height = '600px';
            iframe.style.border = 'none';
            iframe.style.overflow = 'hidden';

            container.appendChild(iframe);

            // Listen for height adjustments and events
            window.addEventListener('message', (e) => {
                // if (e.origin !== baseUrl) return; // Security check for prod

                if (e.data.type === 'resize') {
                    iframe.style.height = e.data.height + 'px';
                }
                if (e.data.type === 'submitSuccess') {
                    console.log("Application submitted:", e.data.referenceNumber);
                    if (config.onSuccess) {
                        config.onSuccess(e.data.referenceNumber);
                    }
                }
            });
        }
    };
    window.SISWidget = SISWidget;
})();
