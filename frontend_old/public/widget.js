/**
 * School Inquiry System - Embeddable Widget
 * Version: 1.0.0
 * 
 * Usage:
 * <script src="https://sis.com/widget.js" data-school="school-slug" data-theme="#6366f1"></script>
 * 
 * Or with manual initialization:
 * <script>
 *   window.SIS_WIDGET_MANUAL_INIT = true;
 * </script>
 * <script src="https://sis.com/widget.js" data-school="school-slug"></script>
 * <script>
 *   SISWidget.init({ school: 'school-slug', theme: '#6366f1' });
 *   SISWidget.open();
 * </script>
 */
(function() {
    'use strict';

    // Default configuration
    var DEFAULT_CONFIG = {
        apiBaseURL: '', // Will be auto-detected
        buttonPosition: 'bottom-right',
        buttonText: 'Inquire Now',
        themeColor: '#6366f1',
        textColor: '#1f2937',
        backgroundColor: '#ffffff',
        autoOpen: false,
        autoOpenDelay: 5000,
        multiStep: false,
        enableGDPR: true,
        enableRecaptcha: false,
        recaptchaSiteKey: '',
        enableAnalytics: false,
        analyticsId: '',
        metaPixelId: ''
    };

    // Widget State
    var config = {};
    var isOpen = false;
    var isInitialized = false;
    var currentStep = 1;
    var schoolConfig = null;

    // DOM Elements
    var widgetContainer = null;
    var widgetModal = null;
    var widgetButton = null;
    var widgetOverlay = null;

    /**
     * Initialize the widget
     * @param {Object} customConfig - Optional configuration object
     */
    function init(customConfig) {
        if (isInitialized) return;
        if (document.getElementById('sis-widget-container')) return;

        // Merge configuration
        config = Object.assign({}, DEFAULT_CONFIG, customConfig || {});

        // Detect API base URL from script tag
        var scriptTag = document.currentScript || document.querySelector('script[data-school]');
        if (scriptTag) {
            var scriptSrc = scriptTag.src;
            if (scriptSrc) {
                var url = new URL(scriptSrc);
                config.apiBaseURL = url.origin + '/api/v1';
            }
            
            // Read data attributes
            var schoolSlug = scriptTag.getAttribute('data-school');
            if (schoolSlug) config.schoolSlug = schoolSlug;
            
            var theme = scriptTag.getAttribute('data-theme');
            if (theme) config.themeColor = theme;
            
            var position = scriptTag.getAttribute('data-position');
            if (position) config.buttonPosition = position;
            
            var buttonText = scriptTag.getAttribute('data-button-text');
            if (buttonText) config.buttonText = buttonText;
            
            var autoOpen = scriptTag.getAttribute('data-auto-open');
            if (autoOpen) config.autoOpen = autoOpen === 'true';
        }

        // Validate required config
        if (!config.schoolSlug) {
            console.error('SIS Widget: School slug is required. Add data-school attribute to script tag.');
            return;
        }

        // Load school configuration
        loadSchoolConfig().then(function() {
            injectStyles();
            createWidgetElements();
            bindEvents();
            isInitialized = true;

            if (config.autoOpen && config.autoOpenDelay > 0) {
                setTimeout(function() { open(); }, config.autoOpenDelay);
            }

            if (config.enableAnalytics && typeof gtag !== 'undefined') {
                gtag('event', 'widget_loaded', { 'school_name': schoolConfig?.school_name });
            }
        }).catch(function(err) {
            console.error('SIS Widget: Failed to load configuration', err);
        });
    }

    /**
     * Load school configuration from API
     */
    function loadSchoolConfig() {
        return new Promise(function(resolve, reject) {
            var xhr = new XMLHttpRequest();
            xhr.open('GET', config.apiBaseURL + '/widget/' + config.schoolSlug + '/config', true);
            xhr.onreadystatechange = function() {
                if (xhr.readyState === 4) {
                    if (xhr.status === 200) {
                        try {
                            schoolConfig = JSON.parse(xhr.responseText);
                            // Merge server config with defaults
                            if (schoolConfig.theme_color) config.themeColor = schoolConfig.theme_color;
                            if (schoolConfig.school_name) config.schoolName = schoolConfig.school_name;
                            if (schoolConfig.school_logo) config.schoolLogo = schoolConfig.school_logo;
                            if (schoolConfig.form_title) config.formTitle = schoolConfig.form_title;
                            if (schoolConfig.form_subtitle) config.formSubtitle = schoolConfig.form_subtitle;
                            if (schoolConfig.grade_options) config.gradeOptions = schoolConfig.grade_options;
                            if (schoolConfig.current_academic_year) config.currentAcademicYear = schoolConfig.current_academic_year;
                            resolve(schoolConfig);
                        } catch (e) {
                            reject(e);
                        }
                    } else {
                        reject(new Error('Failed to load configuration'));
                    }
                }
            };
            xhr.onerror = function() { reject(new Error('Network error')); };
            xhr.send();
        });
    }

    /**
     * Inject widget styles
     */
    function injectStyles() {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = config.apiBaseURL + '/widget/' + config.schoolSlug + '/styles.css';
        link.id = 'sis-widget-styles';
        document.head.appendChild(link);
    }

    /**
     * Create widget DOM elements
     */
    function createWidgetElements() {
        widgetContainer = document.createElement('div');
        widgetContainer.id = 'sis-widget-container';
        widgetContainer.className = 'sis-widget sis-widget--' + config.buttonPosition;
        widgetContainer.style.setProperty('--sis-primary-color', config.themeColor);
        widgetContainer.style.setProperty('--sis-text-color', config.textColor);
        widgetContainer.style.setProperty('--sis-bg-color', config.backgroundColor);

        widgetButton = document.createElement('button');
        widgetButton.className = 'sis-widget__button';
        widgetButton.innerHTML = '<span class="sis-widget__button-text">' + escapeHtml(config.buttonText) + '</span>' +
            '<span class="sis-widget__button-icon">' + getChatIcon() + '</span>';
        widgetButton.setAttribute('aria-label', 'Open inquiry form');

        widgetModal = document.createElement('div');
        widgetModal.className = 'sis-widget__modal';
        widgetModal.setAttribute('role', 'dialog');
        widgetModal.setAttribute('aria-modal', 'true');
        widgetModal.setAttribute('aria-labelledby', 'sis-widget-title');

        widgetOverlay = document.createElement('div');
        widgetOverlay.className = 'sis-widget__overlay';

        widgetModal.innerHTML = buildModalContent();

        widgetContainer.appendChild(widgetButton);
        widgetContainer.appendChild(widgetOverlay);
        widgetContainer.appendChild(widgetModal);

        document.body.appendChild(widgetContainer);
    }

    /**
     * Build modal HTML content
     */
    function buildModalContent() {
        var logoHtml = config.schoolLogo ? '<img src="' + escapeHtml(config.schoolLogo) + '" alt="" class="sis-widget__logo">' : '';
        var title = config.formTitle || 'Inquire About Admission';
        var subtitle = config.formSubtitle || "Fill out the form below and we'll be in touch shortly.";

        var header = '<div class="sis-widget__header">' + logoHtml +
            '<div class="sis-widget__header-text">' +
            '<h2 id="sis-widget-title" class="sis-widget__title">' + escapeHtml(title) + '</h2>' +
            '<p class="sis-widget__subtitle">' + escapeHtml(subtitle) + '</p>' +
            '</div>' +
            '<button type="button" class="sis-widget__close" aria-label="Close">' + getCloseIcon() + '</button>' +
            '</div>';

        var formContent = buildFormContent();
        var footer = '<div class="sis-widget__footer"><p class="sis-widget__powered-by">Powered by <a href="https://sis.com" target="_blank" rel="noopener">SIS</a></p></div>';

        return header + formContent + footer;
    }

    /**
     * Build form content
     */
    function buildFormContent() {
        var formHtml = '<form class="sis-widget__form" id="sis-widget-form" novalidate>';

        formHtml += '<div class="sis-widget__fields">';

        // Parent/Guardian Fields
        formHtml += '<div class="sis-widget__field-group">' +
            '<h3 class="sis-widget__group-title">Parent/Guardian Information</h3>';
        
        formHtml += buildFieldHTML({
            name: 'parent_first_name',
            type: 'text',
            label: 'First Name',
            placeholder: 'Enter first name',
            required: true
        });

        formHtml += buildFieldHTML({
            name: 'parent_last_name',
            type: 'text',
            label: 'Last Name',
            placeholder: 'Enter last name',
            required: true
        });

        formHtml += buildFieldHTML({
            name: 'email',
            type: 'email',
            label: 'Email Address',
            placeholder: 'your@email.com',
            required: true
        });

        formHtml += buildFieldHTML({
            name: 'phone',
            type: 'tel',
            label: 'Phone Number',
            placeholder: '+1 (555) 000-0000',
            required: false
        });

        formHtml += '</div>'; // End parent group

        // Student Information
        formHtml += '<div class="sis-widget__field-group">' +
            '<h3 class="sis-widget__group-title">Student Information</h3>';

        formHtml += buildFieldHTML({
            name: 'student_first_name',
            type: 'text',
            label: 'Student First Name',
            placeholder: "Enter student's first name",
            required: false
        });

        formHtml += buildFieldHTML({
            name: 'student_last_name',
            type: 'text',
            label: 'Student Last Name',
            placeholder: "Enter student's last name",
            required: false
        });

        formHtml += buildFieldHTML({
            name: 'student_dob',
            type: 'date',
            label: 'Date of Birth',
            placeholder: '',
            required: false
        });

        // Grade selection
        var gradeOptions = config.gradeOptions || ['Pre-K', 'Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
        formHtml += buildFieldHTML({
            name: 'grade_applying',
            type: 'select',
            label: 'Grade Applying For',
            placeholder: 'Select a grade',
            required: true,
            options: gradeOptions
        });

        // Academic Year
        var years = config.gradeOptions || ['2025-2026', '2026-2027', '2027-2028'];
        formHtml += buildFieldHTML({
            name: 'academic_year',
            type: 'select',
            label: 'Academic Year',
            placeholder: 'Select academic year',
            required: true,
            options: years
        });

        formHtml += '</div>'; // End student group

        // Additional Information
        formHtml += buildFieldHTML({
            name: 'message',
            type: 'textarea',
            label: 'Additional Message',
            placeholder: 'Tell us more about your inquiry...',
            required: false
        });

        // Hidden source field
        formHtml += '<input type="hidden" name="source" value="widget">';

        // GDPR Consent
        if (config.enableGDPR) {
            formHtml += buildFieldHTML({
                name: 'gdpr_consent',
                type: 'checkbox',
                label: 'I agree to the privacy policy and consent to being contacted regarding my inquiry.',
                placeholder: '',
                required: true
            });
        }

        formHtml += '</div>'; // End fields

        // Submit button
        formHtml += '<button type="submit" class="sis-widget__btn sis-widget__btn--primary sis-widget__submit">Submit Inquiry</button>';
        
        // Error container
        formHtml += '<div class="sis-widget__error" role="alert" aria-live="polite"></div>';

        formHtml += '</form>';

        // Success message
        formHtml += '<div class="sis-widget__success" role="status" aria-live="polite" style="display: none;">' +
            '<div class="sis-widget__success-icon">' + getSuccessIcon() + '</div>' +
            '<h3 class="sis-widget__success-title">Thank You!</h3>' +
            '<p class="sis-widget__success-message">Thank you for your inquiry! Our admissions team will contact you within 24-48 hours.</p>' +
            '<button type="button" class="sis-widget__btn sis-widget__btn--primary" data-action="close">Close</button>' +
            '</div>';

        // Loading overlay
        formHtml += '<div class="sis-widget__loading" style="display: none;">' +
            '<div class="sis-widget__spinner"></div><p>Submitting your inquiry...</p></div>';

        return '<div class="sis-widget__body">' + formHtml + '</div>';
    }

    /**
     * Build individual field HTML
     */
    function buildFieldHTML(field) {
        var html = '<div class="sis-widget__field" data-field="' + field.name + '">';

        if (field.type !== 'checkbox') {
            html += '<label class="sis-widget__label" for="sis-field-' + field.name + '">' + 
                escapeHtml(field.label) + 
                (field.required ? ' <span class="sis-widget__required">*</span>' : '') +
                '</label>';
        }

        var inputAttrs = 'id="sis-field-' + field.name + '" ' +
            'name="' + field.name + '" ' +
            'class="sis-widget__input sis-widget__input--' + field.type + '" ' +
            (field.placeholder ? 'placeholder="' + escapeHtml(field.placeholder) + '" ' : '') +
            (field.required ? 'required ' : '');

        switch (field.type) {
            case 'select':
                html += '<select ' + inputAttrs + '>' +
                    '<option value="">' + (field.placeholder || 'Select...') + '</option>';
                if (field.options) {
                    field.options.forEach(function(opt) {
                        html += '<option value="' + escapeHtml(opt) + '">' + escapeHtml(opt) + '</option>';
                    });
                }
                html += '</select>';
                break;

            case 'textarea':
                html += '<textarea ' + inputAttrs + ' rows="4"></textarea>';
                break;

            case 'checkbox':
                html += '<label class="sis-widget__checkbox-label">' +
                    '<input type="checkbox" ' + inputAttrs + '>' +
                    '<span class="sis-widget__checkbox-text">' + escapeHtml(field.label) + 
                    (field.required ? ' <span class="sis-widget__required">*</span>' : '') +
                    '</span>' +
                    '</label>';
                break;

            case 'date':
                html += '<input type="date" ' + inputAttrs + '>';
                break;

            case 'tel':
                html += '<input type="tel" ' + inputAttrs + '>';
                break;

            case 'email':
                html += '<input type="email" ' + inputAttrs + '>';
                break;

            default:
                html += '<input type="text" ' + inputAttrs + '>';
        }

        html += '<span class="sis-widget__field-error" aria-live="polite"></span>';
        html += '</div>';
        return html;
    }

    /**
     * Bind event listeners
     */
    function bindEvents() {
        widgetButton.addEventListener('click', function(e) { 
            e.preventDefault(); 
            toggle(); 
        });
        
        widgetModal.querySelector('.sis-widget__close').addEventListener('click', close);
        widgetOverlay.addEventListener('click', close);

        var form = document.getElementById('sis-widget-form');
        form.addEventListener('submit', handleSubmit);

        widgetModal.addEventListener('click', function(e) {
            if (e.target.matches('[data-action="close"]')) { 
                e.preventDefault(); 
                close(); 
            }
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && isOpen) close();
        });

        form.addEventListener('blur', function(e) {
            if (e.target.classList.contains('sis-widget__input')) {
                validateField(e.target);
            }
        }, true);
    }

    /**
     * Toggle widget open/closed
     */
    function toggle() {
        if (isOpen) {
            close();
        } else {
            open();
        }
    }

    /**
     * Open the widget
     */
    function open() {
        if (!isInitialized) {
            init();
            return;
        }
        
        isOpen = true;
        widgetContainer.classList.add('sis-widget--open');
        widgetModal.setAttribute('aria-hidden', 'false');
        
        setTimeout(function() {
            var firstInput = widgetModal.querySelector('.sis-widget__input');
            if (firstInput) firstInput.focus();
        }, 100);

        if (config.enableAnalytics && typeof gtag !== 'undefined') {
            gtag('event', 'widget_opened', { 'school_name': config.schoolName });
        }
        if (config.metaPixelId && typeof fbq !== 'undefined') {
            fbq('track', 'Lead');
        }
    }

    /**
     * Close the widget
     */
    function close() {
        isOpen = false;
        widgetContainer.classList.remove('sis-widget--open');
        widgetModal.setAttribute('aria-hidden', 'true');
        widgetButton.focus();
    }

    /**
     * Validate a single field
     */
    function validateField(field) {
        var fieldWrapper = field.closest('.sis-widget__field');
        var errorEl = fieldWrapper.querySelector('.sis-widget__field-error');
        var fieldName = field.name;
        var isRequired = field.hasAttribute('required');
        
        var errors = [];
        
        if (isRequired) {
            if (field.type === 'checkbox' && !field.checked) {
                errors.push('This field is required');
            } else if (!field.value.trim()) {
                errors.push('This field is required');
            }
        }
        
        if (field.type === 'email' && field.value) {
            var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(field.value)) {
                errors.push('Please enter a valid email address');
            }
        }

        if (errors.length > 0) {
            field.classList.add('sis-widget__input--error');
            errorEl.textContent = errors[0];
            return false;
        } else {
            field.classList.remove('sis-widget__input--error');
            errorEl.textContent = '';
            return true;
        }
    }

    /**
     * Handle form submission
     */
    function handleSubmit(e) {
        e.preventDefault();
        
        var inputs = widgetModal.querySelectorAll('.sis-widget__input');
        var isValid = true;
        inputs.forEach(function(input) { 
            if (!validateField(input)) isValid = false; 
        });
        if (!isValid) return;

        if (config.enableRecaptcha && typeof grecaptcha !== 'undefined') {
            grecaptcha.ready(function() {
                grecaptcha.execute(config.recaptchaSiteKey, {action: 'submit'}).then(function(token) {
                    submitForm(token);
                });
            });
        } else {
            submitForm();
        }
    }

    /**
     * Submit form data
     */
    function submitForm(recaptchaToken) {
        var form = document.getElementById('sis-widget-form');
        var formData = new FormData(form);
        var data = { school_slug: config.schoolSlug };
        formData.forEach(function(value, key) { data[key] = value; });
        if (recaptchaToken) data.recaptcha_token = recaptchaToken;

        var loadingEl = widgetModal.querySelector('.sis-widget__loading');
        loadingEl.style.display = 'flex';

        fetch(config.apiBaseURL + '/widget/inquire', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        })
        .then(function(response) { return response.json(); })
        .then(function(result) {
            loadingEl.style.display = 'none';
            if (result.success) {
                showSuccess();
                if (config.enableAnalytics && typeof gtag !== 'undefined') {
                    gtag('event', 'widget_submit', {
                        'school_name': config.schoolName,
                        'event_category': 'engagement',
                        'event_label': 'Widget Form Submission'
                    });
                }
            } else {
                showError(result.error || 'Something went wrong. Please try again.');
            }
        })
        .catch(function(error) {
            loadingEl.style.display = 'none';
            showError('Network error. Please check your connection and try again.');
        });
    }

    /**
     * Show success state
     */
    function showSuccess() {
        var form = document.getElementById('sis-widget-form');
        var success = widgetModal.querySelector('.sis-widget__success');
        form.style.display = 'none';
        success.style.display = 'flex';
        setTimeout(function() { resetForm(); }, 5000);
    }

    /**
     * Show error message
     */
    function showError(message) {
        var errorEl = widgetModal.querySelector('.sis-widget__error');
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }

    /**
     * Reset form to initial state
     */
    function resetForm() {
        var form = document.getElementById('sis-widget-form');
        var success = widgetModal.querySelector('.sis-widget__success');
        form.reset();
        form.style.display = 'block';
        success.style.display = 'none';
        var errorEl = widgetModal.querySelector('.sis-widget__error');
        errorEl.textContent = '';
        errorEl.style.display = 'none';
    }

    /**
     * Submit form programmatically
     * @param {Object} formData - Form data to submit
     */
    function submit(formData) {
        return new Promise(function(resolve, reject) {
            var data = Object.assign({ school_slug: config.schoolSlug }, formData);
            
            fetch(config.apiBaseURL + '/widget/inquire', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            })
            .then(function(response) { return response.json(); })
            .then(resolve)
            .catch(reject);
        });
    }

    /**
     * Escape HTML to prevent XSS
     */
    function escapeHtml(text) {
        if (!text) return '';
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Get chat icon SVG
     */
    function getChatIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
    }

    /**
     * Get close icon SVG
     */
    function getCloseIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
    }

    /**
     * Get success icon SVG
     */
    function getSuccessIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 12 15 16 10"></polyline></svg>';
    }

    // Public API
    window.SISWidget = {
        init: init,
        open: open,
        close: close,
        toggle: toggle,
        submit: submit,
        config: config,
        version: '1.0.0'
    };

    // Auto-initialize if not explicitly disabled
    if (!window.SIS_WIDGET_MANUAL_INIT) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() {
                // Auto-init only if school slug is provided in script tag
                var scriptTag = document.currentScript || document.querySelector('script[data-school]');
                if (scriptTag && scriptTag.getAttribute('data-school')) {
                    init();
                }
            });
        } else {
            var scriptTag = document.currentScript || document.querySelector('script[data-school]');
            if (scriptTag && scriptTag.getAttribute('data-school')) {
                init();
            }
        }
    }

})();
