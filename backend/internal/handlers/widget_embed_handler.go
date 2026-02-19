package handlers

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// WidgetEmbedConfig represents the configuration for the embeddable widget
type WidgetEmbedConfig struct {
	SchoolSlug        string        `json:"school_slug"`
	SchoolName        string        `json:"school_name"`
	SchoolLogo        string        `json:"school_logo,omitempty"`
	ThemeColor        string        `json:"theme_color"`
	TextColor         string        `json:"text_color"`
	BackgroundColor   string        `json:"background_color"`
	GradeOptions      []string      `json:"grade_options"`
	AcademicYears     []string      `json:"academic_years"`
	CurrentYear       string        `json:"current_academic_year"`
	FormTitle         string        `json:"form_title"`
	FormSubtitle      string        `json:"form_subtitle"`
	SubmitButtonText  string        `json:"submit_button_text"`
	SuccessMessage    string        `json:"success_message"`
	PrivacyPolicyURL  string        `json:"privacy_policy_url,omitempty"`
	EnableGDPR        bool          `json:"enable_gdpr"`
	EnableRecaptcha   bool          `json:"enable_recaptcha"`
	RecaptchaSiteKey  string        `json:"recaptcha_site_key,omitempty"`
	EnableAnalytics   bool          `json:"enable_analytics"`
	AnalyticsID       string        `json:"analytics_id,omitempty"`
	MetaPixelID       string        `json:"meta_pixel_id,omitempty"`
	Fields            []WidgetField `json:"fields"`
	MultiStep         bool          `json:"multi_step"`
	ButtonPosition    string        `json:"button_position"`
	ButtonText        string        `json:"button_text"`
	AutoOpen          bool          `json:"auto_open"`
	AutoOpenDelay     int           `json:"auto_open_delay"`
}

// WidgetField represents a configurable form field
type WidgetField struct {
	Name        string   `json:"name"`
	Type        string   `json:"type"`
	Label       string   `json:"label"`
	Placeholder string   `json:"placeholder,omitempty"`
	Required    bool     `json:"required"`
	Options     []string `json:"options,omitempty"`
	Validation  string   `json:"validation,omitempty"`
	Step        int      `json:"step"`
}

// GenerateWidgetScript returns the dynamic JavaScript file for the widget
func GenerateWidgetScript(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		slug := c.Param("slug")

		// Get base URL
		baseURL := getBaseURL(c)

		// Fetch school configuration
		config, err := getWidgetEmbedConfig(db, slug)
		if err != nil {
			c.String(http.StatusNotFound, "// Widget configuration not found")
			return
		}

		// Generate the JavaScript with injected config
		js := generateWidgetJavaScript(config, baseURL)

		c.Header("Content-Type", "application/javascript")
		c.Header("Cache-Control", "public, max-age=300") // Cache for 5 minutes
		c.String(http.StatusOK, js)
	}
}

// GenerateWidgetStyles returns the dynamic CSS file for the widget
func GenerateWidgetStyles(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		slug := c.Param("slug")

		// Fetch school configuration
		config, err := getWidgetEmbedConfig(db, slug)
		if err != nil {
			c.String(http.StatusNotFound, "/* Widget configuration not found */")
			return
		}

		// Generate the CSS with injected theme variables
		css := generateWidgetCSS(config)

		c.Header("Content-Type", "text/css")
		c.Header("Cache-Control", "public, max-age=300")
		c.String(http.StatusOK, css)
	}
}

// ServeWidgetForm serves the standalone form page for iframe embedding
func ServeWidgetForm(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		slug := c.Param("slug")

		baseURL := getBaseURL(c)

		// Fetch school configuration
		config, err := getWidgetEmbedConfig(db, slug)
		if err != nil {
			c.HTML(http.StatusNotFound, "widget_error.html", gin.H{
				"error": "School not found",
			})
			return
		}

		// Generate the HTML page
		html := generateWidgetHTML(config, baseURL)

		c.Header("Content-Type", "text/html; charset=utf-8")
		c.Header("X-Frame-Options", "ALLOWALL") // Allow embedding in iframes
		c.String(http.StatusOK, html)
	}
}

// GetWidgetEmbedConfig returns the widget configuration for a school
func GetWidgetEmbedConfig(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		slug := c.Param("slug")

		config, err := getWidgetEmbedConfig(db, slug)
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "School not found"})
			return
		}

		c.JSON(http.StatusOK, config)
	}
}

// getWidgetEmbedConfig fetches widget configuration from database
func getWidgetEmbedConfig(db *gorm.DB, slug string) (*WidgetEmbedConfig, error) {
	var school struct {
		ID      string  `gorm:"column:id"`
		Name    string  `gorm:"column:name"`
		Slug    string  `gorm:"column:slug"`
		LogoURL *string `gorm:"column:logo_url"`
	}

	if err := db.Raw(`
		SELECT id, name, slug, logo_url 
		FROM schools 
		WHERE slug = ? AND is_active = true AND deleted_at IS NULL
	`, slug).Scan(&school).Error; err != nil {
		return nil, err
	}

	if school.ID == "" {
		return nil, fmt.Errorf("school not found")
	}

	// Default configuration
	config := &WidgetEmbedConfig{
		SchoolSlug:       slug,
		SchoolName:       school.Name,
		ThemeColor:       "#6366f1",
		TextColor:        "#1f2937",
		BackgroundColor:  "#ffffff",
		GradeOptions:     getDefaultGradeOptions(),
		AcademicYears:    getDefaultAcademicYears(),
		CurrentYear:      "2026-2027",
		FormTitle:        "Inquire About Admission",
		FormSubtitle:     "Fill out the form below and we'll be in touch shortly.",
		SubmitButtonText: "Submit Inquiry",
		SuccessMessage:   "Thank you for your inquiry! Our admissions team will contact you within 24-48 hours.",
		EnableGDPR:       true,
		EnableRecaptcha:  false,
		EnableAnalytics:  false,
		MultiStep:        false,
		ButtonPosition:   "bottom-right",
		ButtonText:       "Inquire Now",
		AutoOpen:         false,
		AutoOpenDelay:    5000,
		Fields:           getDefaultFields(),
	}

	if school.LogoURL != nil {
		config.SchoolLogo = *school.LogoURL
	}

	return config, nil
}

// getDefaultGradeOptions returns default grade options
func getDefaultGradeOptions() []string {
	return []string{
		"Pre-K",
		"Kindergarten",
		"Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5",
		"Grade 6", "Grade 7", "Grade 8",
		"Grade 9", "Grade 10", "Grade 11", "Grade 12",
	}
}

// getDefaultAcademicYears returns default academic year options
func getDefaultAcademicYears() []string {
	return []string{
		"2025-2026",
		"2026-2027",
		"2027-2028",
	}
}

// getDefaultFields returns default form fields
func getDefaultFields() []WidgetField {
	return []WidgetField{
		{
			Name:        "parent_first_name",
			Type:        "text",
			Label:       "Parent/Guardian First Name",
			Placeholder: "Enter first name",
			Required:    true,
			Step:        1,
		},
		{
			Name:        "parent_last_name",
			Type:        "text",
			Label:       "Parent/Guardian Last Name",
			Placeholder: "Enter last name",
			Required:    true,
			Step:        1,
		},
		{
			Name:        "email",
			Type:        "email",
			Label:       "Email Address",
			Placeholder: "your@email.com",
			Required:    true,
			Validation:  "email",
			Step:        1,
		},
		{
			Name:        "phone",
			Type:        "tel",
			Label:       "Phone Number",
			Placeholder: "+1 (555) 000-0000",
			Required:    false,
			Step:        1,
		},
		{
			Name:        "student_first_name",
			Type:        "text",
			Label:       "Student First Name",
			Placeholder: "Enter student's first name",
			Required:    false,
			Step:        1,
		},
		{
			Name:        "student_last_name",
			Type:        "text",
			Label:       "Student Last Name",
			Placeholder: "Enter student's last name",
			Required:    false,
			Step:        1,
		},
		{
			Name:        "student_dob",
			Type:        "date",
			Label:       "Student Date of Birth",
			Required:    false,
			Step:        1,
		},
		{
			Name:        "grade_applying",
			Type:        "select",
			Label:       "Grade Applying For",
			Placeholder: "Select a grade",
			Required:    true,
			Options:     getDefaultGradeOptions(),
			Step:        1,
		},
		{
			Name:        "academic_year",
			Type:        "select",
			Label:       "Academic Year",
			Placeholder: "Select academic year",
			Required:    true,
			Options:     getDefaultAcademicYears(),
			Step:        1,
		},
		{
			Name:        "message",
			Type:        "textarea",
			Label:       "Additional Message",
			Placeholder: "Tell us more about your inquiry...",
			Required:    false,
			Step:        1,
		},
		{
			Name:        "source",
			Type:        "hidden",
			Required:    false,
			Step:        1,
		},
		{
			Name:     "gdpr_consent",
			Type:     "checkbox",
			Label:    "I agree to the privacy policy and consent to being contacted regarding my inquiry.",
			Required: true,
			Step:     1,
		},
	}
}

// getBaseURL returns the base URL for the current request
func getBaseURL(c *gin.Context) string {
	scheme := "https"
	if c.Request.TLS == nil {
		scheme = "http"
	}
	return scheme + "://" + c.Request.Host
}

// generateWidgetJavaScript generates the widget JavaScript with embedded config
func generateWidgetJavaScript(config *WidgetEmbedConfig, baseURL string) string {
	configJSON := widgetConfigToJSON(config)
	return fmt.Sprintf(`/**
 * School Inquiry System - Embeddable Widget
 * Version: 1.0.0
 */
(function() {
    'use strict';

    var WIDGET_CONFIG = %s;
    var BASE_URL = '%s';

    var isOpen = false;
    var isInitialized = false;
    var currentStep = 1;

    var widgetContainer = null;
    var widgetModal = null;
    var widgetButton = null;
    var widgetOverlay = null;

    function init() {
        if (isInitialized) return;
        if (document.getElementById('sis-widget-container')) return;

        injectStyles();
        createWidgetElements();
        bindEvents();
        isInitialized = true;

        if (WIDGET_CONFIG.auto_open && WIDGET_CONFIG.auto_open_delay > 0) {
            setTimeout(function() { open(); }, WIDGET_CONFIG.auto_open_delay);
        }

        if (WIDGET_CONFIG.enable_analytics && typeof gtag !== 'undefined') {
            gtag('event', 'widget_loaded', { 'school_name': WIDGET_CONFIG.school_name });
        }
    }

    function injectStyles() {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = BASE_URL + '/api/v1/widget/' + WIDGET_CONFIG.school_slug + '/styles.css';
        link.id = 'sis-widget-styles';
        document.head.appendChild(link);
    }

    function createWidgetElements() {
        widgetContainer = document.createElement('div');
        widgetContainer.id = 'sis-widget-container';
        widgetContainer.className = 'sis-widget sis-widget--' + WIDGET_CONFIG.button_position;

        widgetButton = document.createElement('button');
        widgetButton.className = 'sis-widget__button';
        widgetButton.innerHTML = '<span class="sis-widget__button-text">' + escapeHtml(WIDGET_CONFIG.button_text) + '</span>' +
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

    function buildModalContent() {
        var logoHtml = WIDGET_CONFIG.school_logo ? '<img src="' + escapeHtml(WIDGET_CONFIG.school_logo) + '" alt="" class="sis-widget__logo">' : '';
        var header = '<div class="sis-widget__header">' + logoHtml +
            '<div class="sis-widget__header-text">' +
            '<h2 id="sis-widget-title" class="sis-widget__title">' + escapeHtml(WIDGET_CONFIG.form_title) + '</h2>' +
            '<p class="sis-widget__subtitle">' + escapeHtml(WIDGET_CONFIG.form_subtitle) + '</p>' +
            '</div>' +
            '<button type="button" class="sis-widget__close" aria-label="Close">' + getCloseIcon() + '</button>' +
            '</div>';

        var formContent = buildFormContent();
        var footer = '<div class="sis-widget__footer"><p class="sis-widget__powered-by">Powered by <a href="https://sis.com" target="_blank" rel="noopener">SIS</a></p></div>';

        return header + formContent + footer;
    }

    function buildFormContent() {
        var formHtml = '<form class="sis-widget__form" id="sis-widget-form" novalidate>';

        if (WIDGET_CONFIG.multi_step) {
            formHtml += '<div class="sis-widget__progress"><div class="sis-widget__progress-bar" style="width: ' + (100 / 1) + '%%"></div>' +
                '<span class="sis-widget__progress-text">Step ' + currentStep + ' of 1</span></div>';
        }

        formHtml += '<div class="sis-widget__fields">';

        WIDGET_CONFIG.fields.forEach(function(field) {
            if (field.type === 'hidden') {
                formHtml += '<input type="hidden" name="' + field.name + '" value="widget">';
                return;
            }
            formHtml += buildFieldHTML(field);
        });

        formHtml += '</div>';
        formHtml += '<button type="submit" class="sis-widget__btn sis-widget__btn--primary sis-widget__submit">' + escapeHtml(WIDGET_CONFIG.submit_button_text) + '</button>';
        formHtml += '<div class="sis-widget__error" role="alert" aria-live="polite"></div>';
        formHtml += '</form>';

        formHtml += '<div class="sis-widget__success" role="status" aria-live="polite" style="display: none;">' +
            '<div class="sis-widget__success-icon">' + getSuccessIcon() + '</div>' +
            '<h3 class="sis-widget__success-title">Thank You!</h3>' +
            '<p class="sis-widget__success-message">' + escapeHtml(WIDGET_CONFIG.success_message) + '</p>' +
            '<button type="button" class="sis-widget__btn sis-widget__btn--primary" data-action="close">Close</button>' +
            '</div>';

        formHtml += '<div class="sis-widget__loading" style="display: none;">' +
            '<div class="sis-widget__spinner"></div><p>Submitting your inquiry...</p></div>';

        return '<div class="sis-widget__body">' + formHtml + '</div>';
    }

    function buildFieldHTML(field) {
        var html = '<div class="sis-widget__field" data-field="' + field.name + '">';

        if (field.type !== 'checkbox') {
            html += '<label class="sis-widget__label" for="sis-field-' + field.name + '">' + escapeHtml(field.label) + (field.required ? ' <span class="sis-widget__required">*</span>' : '') + '</label>';
        }

        var inputAttrs = 'id="sis-field-' + field.name + '" name="' + field.name + '" class="sis-widget__input sis-widget__input--' + field.type + '" ' + (field.placeholder ? 'placeholder="' + escapeHtml(field.placeholder) + '" ' : '') + (field.required ? 'required ' : '');

        switch (field.type) {
            case 'select':
                html += '<select ' + inputAttrs + '><option value="">' + (field.placeholder || 'Select...') + '</option>';
                if (field.options) {
                    field.options.forEach(function(opt) { html += '<option value="' + escapeHtml(opt) + '">' + escapeHtml(opt) + '</option>'; });
                }
                html += '</select>';
                break;
            case 'textarea':
                html += '<textarea ' + inputAttrs + ' rows="4"></textarea>';
                break;
            case 'checkbox':
                html += '<label class="sis-widget__checkbox-label"><input type="checkbox" ' + inputAttrs + '><span class="sis-widget__checkbox-text">' + escapeHtml(field.label) + (field.required ? ' <span class="sis-widget__required">*</span>' : '') + '</span></label>';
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

        html += '<span class="sis-widget__field-error" aria-live="polite"></span></div>';
        return html;
    }

    function bindEvents() {
        widgetButton.addEventListener('click', function(e) { e.preventDefault(); toggle(); });
        widgetModal.querySelector('.sis-widget__close').addEventListener('click', close);
        widgetOverlay.addEventListener('click', close);

        var form = document.getElementById('sis-widget-form');
        form.addEventListener('submit', handleSubmit);

        widgetModal.addEventListener('click', function(e) {
            if (e.target.matches('[data-action="close"]')) { e.preventDefault(); close(); }
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && isOpen) close();
        });

        form.addEventListener('blur', function(e) {
            if (e.target.classList.contains('sis-widget__input')) validateField(e.target);
        }, true);
    }

    function toggle() { if (isOpen) close(); else open(); }

    function open() {
        if (!isInitialized) init();
        isOpen = true;
        widgetContainer.classList.add('sis-widget--open');
        widgetModal.setAttribute('aria-hidden', 'false');
        setTimeout(function() {
            var firstInput = widgetModal.querySelector('.sis-widget__input');
            if (firstInput) firstInput.focus();
        }, 100);
        if (WIDGET_CONFIG.enable_analytics && typeof gtag !== 'undefined') {
            gtag('event', 'widget_opened', { 'school_name': WIDGET_CONFIG.school_name });
        }
        if (WIDGET_CONFIG.meta_pixel_id && typeof fbq !== 'undefined') fbq('track', 'Lead');
    }

    function close() {
        isOpen = false;
        widgetContainer.classList.remove('sis-widget--open');
        widgetModal.setAttribute('aria-hidden', 'true');
        widgetButton.focus();
    }

    function validateField(field) {
        var fieldName = field.name;
        var fieldConfig = WIDGET_CONFIG.fields.find(function(f) { return f.name === fieldName; });
        var errorEl = field.closest('.sis-widget__field').querySelector('.sis-widget__field-error');
        var errors = [];

        if (fieldConfig && fieldConfig.required) {
            if (field.type === 'checkbox' && !field.checked) errors.push('This field is required');
            else if (!field.value.trim()) errors.push('This field is required');
        }
        if (fieldConfig && fieldConfig.validation === 'email' && field.value) {
            var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(field.value)) errors.push('Please enter a valid email address');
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

    function handleSubmit(e) {
        e.preventDefault();
        var inputs = widgetModal.querySelectorAll('.sis-widget__input');
        var isValid = true;
        inputs.forEach(function(input) { if (!validateField(input)) isValid = false; });
        if (!isValid) return;

        if (WIDGET_CONFIG.enable_recaptcha && typeof grecaptcha !== 'undefined') {
            grecaptcha.ready(function() {
                grecaptcha.execute(WIDGET_CONFIG.recaptcha_site_key, {action: 'submit'}).then(function(token) { submitForm(token); });
            });
        } else {
            submitForm();
        }
    }

    function submitForm(recaptchaToken) {
        var form = document.getElementById('sis-widget-form');
        var formData = new FormData(form);
        var data = { school_slug: WIDGET_CONFIG.school_slug };
        formData.forEach(function(value, key) { data[key] = value; });
        if (recaptchaToken) data.recaptcha_token = recaptchaToken;

        var loadingEl = widgetModal.querySelector('.sis-widget__loading');
        loadingEl.style.display = 'flex';

        fetch(BASE_URL + '/api/v1/widget/inquire', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        })
        .then(function(response) { return response.json(); })
        .then(function(result) {
            loadingEl.style.display = 'none';
            if (result.success) {
                showSuccess();
                if (WIDGET_CONFIG.enable_analytics && typeof gtag !== 'undefined') {
                    gtag('event', 'widget_submit', { 'school_name': WIDGET_CONFIG.school_name, 'event_category': 'engagement', 'event_label': 'Widget Form Submission' });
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

    function showSuccess() {
        var form = document.getElementById('sis-widget-form');
        var success = widgetModal.querySelector('.sis-widget__success');
        form.style.display = 'none';
        success.style.display = 'flex';
        setTimeout(function() { resetForm(); }, 5000);
    }

    function showError(message) {
        var errorEl = widgetModal.querySelector('.sis-widget__error');
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }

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

    function escapeHtml(text) {
        if (!text) return '';
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function getChatIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
    }

    function getCloseIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
    }

    function getSuccessIcon() {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 12 15 16 10"></polyline></svg>';
    }

    window.SISWidget = {
        init: init,
        open: open,
        close: close,
        toggle: toggle,
        config: WIDGET_CONFIG
    };

    if (!window.SIS_WIDGET_MANUAL_INIT) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
})();
`, configJSON, baseURL)
}

// generateWidgetCSS generates the widget CSS with embedded theme variables
func generateWidgetCSS(config *WidgetEmbedConfig) string {
	return fmt.Sprintf(`/**
 * School Inquiry System - Widget Styles
 * Version: 1.0.0
 */

:root {
  --sis-primary-color: %s;
  --sis-text-color: %s;
  --sis-bg-color: %s;
  --sis-border-color: #e5e7eb;
  --sis-error-color: #ef4444;
  --sis-success-color: #10b981;
  --sis-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  --sis-radius: 12px;
  --sis-transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.sis-widget {
  --button-size: 56px;
  position: fixed;
  z-index: 999999;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.sis-widget--bottom-right { bottom: 24px; right: 24px; }
.sis-widget--bottom-left { bottom: 24px; left: 24px; }
.sis-widget--top-right { top: 24px; right: 24px; }
.sis-widget--top-left { top: 24px; left: 24px; }

.sis-widget__button {
  width: var(--button-size);
  height: var(--button-size);
  border-radius: 50%%;
  background: var(--sis-primary-color);
  color: white;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
  transition: var(--sis-transition);
  position: relative;
  overflow: hidden;
}

.sis-widget__button:hover { transform: scale(1.05); box-shadow: 0 6px 20px rgba(99, 102, 241, 0.5); }
.sis-widget__button:active { transform: scale(0.95); }

.sis-widget__button-text {
  position: absolute;
  opacity: 0;
  transform: translateX(-10px);
  transition: var(--sis-transition);
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
  padding: 0 16px;
}

.sis-widget__button-icon { display: flex; align-items: center; justify-content: center; transition: var(--sis-transition); }

.sis-widget__button:hover .sis-widget__button-text {
  opacity: 1;
  transform: translateX(0);
  position: static;
  margin-right: 8px;
}

.sis-widget--open .sis-widget__button { display: none; }

.sis-widget__overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  opacity: 0;
  visibility: hidden;
  transition: var(--sis-transition);
  backdrop-filter: blur(4px);
}

.sis-widget--open .sis-widget__overlay { opacity: 1; visibility: visible; }

.sis-widget__modal {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 420px;
  max-width: calc(100vw - 48px);
  max-height: calc(100vh - 48px);
  background: var(--sis-bg-color);
  border-radius: var(--sis-radius);
  box-shadow: var(--sis-shadow);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  opacity: 0;
  transform: scale(0.9) translateY(20px);
  transition: var(--sis-transition);
  pointer-events: none;
}

.sis-widget--bottom-left .sis-widget__modal,
.sis-widget--top-left .sis-widget__modal { right: auto; left: 24px; }

.sis-widget--top-right .sis-widget__modal,
.sis-widget--top-left .sis-widget__modal { bottom: auto; top: 24px; transform: scale(0.9) translateY(-20px); }

.sis-widget--open .sis-widget__modal { opacity: 1; transform: scale(1) translateY(0); pointer-events: auto; }

.sis-widget__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px;
  background: linear-gradient(135deg, var(--sis-primary-color), color-mix(in srgb, var(--sis-primary-color) 80%%, black));
  color: white;
  position: relative;
}

.sis-widget__logo { width: 40px; height: 40px; object-fit: contain; border-radius: 8px; background: white; padding: 4px; }
.sis-widget__header-text { flex: 1; min-width: 0; }
.sis-widget__title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.3; }
.sis-widget__subtitle { margin: 4px 0 0; font-size: 13px; opacity: 0.9; line-height: 1.4; }

.sis-widget__close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: var(--sis-transition);
}
.sis-widget__close:hover { background: rgba(255, 255, 255, 0.3); }

.sis-widget__body { flex: 1; overflow-y: auto; padding: 20px; position: relative; }

.sis-widget__form { display: flex; flex-direction: column; gap: 16px; }

.sis-widget__progress {
  margin-bottom: 20px;
  position: relative;
  background: #e5e7eb;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
}
.sis-widget__progress-bar { height: 100%%; background: var(--sis-primary-color); transition: width 0.3s ease; }
.sis-widget__progress-text { position: absolute; top: 8px; right: 0; font-size: 12px; color: #6b7280; }

.sis-widget__fields { display: flex; flex-direction: column; gap: 16px; }
.sis-widget__field { display: flex; flex-direction: column; gap: 6px; }

.sis-widget__label { font-size: 14px; font-weight: 500; color: var(--sis-text-color); }
.sis-widget__required { color: var(--sis-error-color); }

.sis-widget__input {
  padding: 12px 16px;
  border: 1px solid var(--sis-border-color);
  border-radius: 8px;
  font-size: 15px;
  color: var(--sis-text-color);
  background: white;
  transition: var(--sis-transition);
  width: 100%%;
  box-sizing: border-box;
}

.sis-widget__input:focus { outline: none; border-color: var(--sis-primary-color); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1); }
.sis-widget__input--error { border-color: var(--sis-error-color); }
.sis-widget__input--error:focus { box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1); }
.sis-widget__input--textarea { resize: vertical; min-height: 80px; }

.sis-widget__input--select {
  appearance: none;
  background-image: url("data:image/svg+xml,%%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%%3E%%3Cpath fill='%%236b7280' d='M6 8L1 3h10z'%%3E%%3C/path%%3E%%3C/svg%%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 36px;
}

.sis-widget__checkbox-label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  font-size: 14px;
  line-height: 1.5;
}

.sis-widget__checkbox-label input[type="checkbox"] {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: var(--sis-primary-color);
  cursor: pointer;
}

.sis-widget__checkbox-text { flex: 1; }

.sis-widget__field-error { font-size: 12px; color: var(--sis-error-color); min-height: 16px; }

.sis-widget__step-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; }

.sis-widget__btn {
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: var(--sis-transition);
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.sis-widget__btn--primary { background: var(--sis-primary-color); color: white; flex: 1; }
.sis-widget__btn--primary:hover { filter: brightness(1.1); }
.sis-widget__btn--secondary { background: #f3f4f6; color: var(--sis-text-color); }
.sis-widget__btn--secondary:hover { background: #e5e7eb; }
.sis-widget__submit { margin-top: 8px; }

.sis-widget__error {
  padding: 12px 16px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  color: #991b1b;
  font-size: 14px;
  display: none;
}

.sis-widget__success {
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 40px 20px;
  gap: 16px;
}

.sis-widget__success-icon { width: 64px; height: 64px; color: var(--sis-success-color); }
.sis-widget__success-title { margin: 0; font-size: 24px; font-weight: 600; color: var(--sis-text-color); }
.sis-widget__success-message { margin: 0; font-size: 15px; color: #6b7280; line-height: 1.6; }

.sis-widget__loading {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  z-index: 10;
}

.sis-widget__spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #e5e7eb;
  border-top-color: var(--sis-primary-color);
  border-radius: 50%%;
  animation: sis-spin 0.8s linear infinite;
}

@keyframes sis-spin { to { transform: rotate(360deg); } }

.sis-widget__footer { padding: 12px 20px; border-top: 1px solid var(--sis-border-color); text-align: center; }

.sis-widget__powered-by { margin: 0; font-size: 12px; color: #9ca3af; }
.sis-widget__powered-by a { color: var(--sis-primary-color); text-decoration: none; font-weight: 500; }
.sis-widget__powered-by a:hover { text-decoration: underline; }

@media (max-width: 480px) {
  .sis-widget { --button-size: 48px; }
  .sis-widget--bottom-right, .sis-widget--bottom-left, .sis-widget--top-right, .sis-widget--top-left {
    bottom: 16px; left: 16px; right: 16px; top: auto;
  }
  .sis-widget__modal {
    position: fixed;
    bottom: 16px; left: 16px; right: 16px;
    width: auto;
    max-height: calc(100vh - 32px);
  }
  .sis-widget--open .sis-widget__modal { transform: translateY(0); }
  .sis-widget__header { padding: 16px; }
  .sis-widget__title { font-size: 16px; }
  .sis-widget__body { padding: 16px; }
}

@media (prefers-color-scheme: dark) {
  .sis-widget__modal { --sis-bg-color: #1f2937; --sis-text-color: #f9fafb; --sis-border-color: #374151; }
  .sis-widget__input { background: #111827; color: #f9fafb; }
  .sis-widget__btn--secondary { background: #374151; color: #f9fafb; }
  .sis-widget__btn--secondary:hover { background: #4b5563; }
  .sis-widget__footer { border-color: #374151; }
}

@media (prefers-reduced-motion: reduce) {
  .sis-widget *, .sis-widget *::before, .sis-widget *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

@media print { .sis-widget { display: none !important; } }
`, config.ThemeColor, config.TextColor, config.BackgroundColor)
}

// generateWidgetHTML generates the standalone HTML page for iframe embedding
func generateWidgetHTML(config *WidgetEmbedConfig, baseURL string) string {
	themeCSS := generateWidgetCSS(config)

	var logoHTML string
	if config.SchoolLogo != "" {
		logoHTML = fmt.Sprintf(`<img src="%s" alt="" class="sis-widget__logo">`, escapeHTML(config.SchoolLogo))
	}

	fieldsHTML := generateStandaloneFormFields(config)

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>%s - Inquiry Form</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            background: transparent;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        %s
        .sis-widget--standalone { position: static; }
        .sis-widget--standalone .sis-widget__modal {
            position: static;
            transform: none;
            opacity: 1;
            pointer-events: auto;
            max-height: none;
            width: 100%%;
            max-width: 480px;
        }
        .sis-widget--standalone .sis-widget__button,
        .sis-widget--standalone .sis-widget__overlay { display: none !important; }
    </style>
</head>
<body>
    <div id="sis-widget-container" class="sis-widget sis-widget--standalone sis-widget--open">
        <div class="sis-widget__modal" role="dialog" aria-modal="true" aria-labelledby="sis-widget-title">
            <div class="sis-widget__header">
                %s
                <div class="sis-widget__header-text">
                    <h2 id="sis-widget-title" class="sis-widget__title">%s</h2>
                    <p class="sis-widget__subtitle">%s</p>
                </div>
            </div>
            <div class="sis-widget__body">
                <form class="sis-widget__form" id="sis-widget-form" novalidate>
                    <div class="sis-widget__fields">
                        %s
                    </div>
                    <button type="submit" class="sis-widget__btn sis-widget__btn--primary sis-widget__submit">%s</button>
                    <div class="sis-widget__error" role="alert" aria-live="polite"></div>
                </form>
                <div class="sis-widget__success" role="status" aria-live="polite" style="display: none;">
                    <div class="sis-widget__success-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 12 15 16 10"></polyline></svg>
                    </div>
                    <h3 class="sis-widget__success-title">Thank You!</h3>
                    <p class="sis-widget__success-message">%s</p>
                </div>
                <div class="sis-widget__loading" style="display: none;">
                    <div class="sis-widget__spinner"></div>
                    <p>Submitting your inquiry...</p>
                </div>
            </div>
            <div class="sis-widget__footer">
                <p class="sis-widget__powered-by">Powered by <a href="https://sis.com" target="_blank" rel="noopener">SIS</a></p>
            </div>
        </div>
    </div>
    <script>
        (function() {
            'use strict';
            var BASE_URL = '%s';
            var SCHOOL_SLUG = '%s';
            
            function validateField(field) {
                var fieldWrapper = field.closest('.sis-widget__field');
                var errorEl = fieldWrapper.querySelector('.sis-widget__field-error');
                var required = field.hasAttribute('required');
                var errors = [];
                
                if (required) {
                    if (field.type === 'checkbox' && !field.checked) errors.push('This field is required');
                    else if (!field.value.trim()) errors.push('This field is required');
                }
                
                if (field.type === 'email' && field.value) {
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) errors.push('Please enter a valid email address');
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
            
            function showError(message) {
                document.querySelector('.sis-widget__error').textContent = message;
                document.querySelector('.sis-widget__error').style.display = 'block';
            }
            
            function showSuccess() {
                document.getElementById('sis-widget-form').style.display = 'none';
                document.querySelector('.sis-widget__success').style.display = 'flex';
                if (window.parent !== window) {
                    window.parent.postMessage({ type: 'sis-widget-success', school: SCHOOL_SLUG }, '*');
                }
            }
            
            document.getElementById('sis-widget-form').addEventListener('submit', function(e) {
                e.preventDefault();
                var isValid = true;
                document.querySelectorAll('.sis-widget__input').forEach(function(input) {
                    if (!validateField(input)) isValid = false;
                });
                if (!isValid) return;
                
                var formData = new FormData(e.target);
                var data = { school_slug: SCHOOL_SLUG };
                formData.forEach(function(v, k) { data[k] = v; });
                
                document.querySelector('.sis-widget__loading').style.display = 'flex';
                
                fetch(BASE_URL + '/api/v1/widget/inquire', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
                .then(function(r) { return r.json(); })
                .then(function(result) {
                    document.querySelector('.sis-widget__loading').style.display = 'none';
                    if (result.success) showSuccess();
                    else showError(result.error || 'Something went wrong.');
                })
                .catch(function() {
                    document.querySelector('.sis-widget__loading').style.display = 'none';
                    showError('Network error. Please try again.');
                });
            });
            
            document.getElementById('sis-widget-form').addEventListener('blur', function(e) {
                if (e.target.classList.contains('sis-widget__input')) validateField(e.target);
            }, true);
        })();
    </script>
</body>
</html>`,
		escapeHTML(config.SchoolName),
		themeCSS,
		logoHTML,
		escapeHTML(config.FormTitle),
		escapeHTML(config.FormSubtitle),
		fieldsHTML,
		escapeHTML(config.SubmitButtonText),
		escapeHTML(config.SuccessMessage),
		baseURL,
		config.SchoolSlug,
	)
}

// generateStandaloneFormFields generates form fields HTML for standalone page
func generateStandaloneFormFields(config *WidgetEmbedConfig) string {
	var html strings.Builder

	for _, field := range config.Fields {
		if field.Type == "hidden" {
			html.WriteString(fmt.Sprintf(`<input type="hidden" name="%s" value="widget">`, field.Name))
			continue
		}

		html.WriteString(fmt.Sprintf(`<div class="sis-widget__field" data-field="%s">`, field.Name))

		if field.Type != "checkbox" {
			html.WriteString(fmt.Sprintf(`<label class="sis-widget__label" for="sis-field-%s">%s%s</label>`,
				field.Name,
				escapeHTML(field.Label),
				func() string {
					if field.Required {
						return ` <span class="sis-widget__required">*</span>`
					}
					return ""
				}(),
			))
		}

		requiredAttr := ""
		if field.Required {
			requiredAttr = "required"
		}

		switch field.Type {
		case "select":
			html.WriteString(fmt.Sprintf(`<select id="sis-field-%s" name="%s" class="sis-widget__input sis-widget__input--select" %s>`,
				field.Name, field.Name, requiredAttr))
			placeholder := "Select..."
			if field.Placeholder != "" {
				placeholder = field.Placeholder
			}
			html.WriteString(fmt.Sprintf(`<option value="">%s</option>`, escapeHTML(placeholder)))
			for _, opt := range field.Options {
				html.WriteString(fmt.Sprintf(`<option value="%s">%s</option>`, escapeHTML(opt), escapeHTML(opt)))
			}
			html.WriteString(`</select>`)

		case "textarea":
			html.WriteString(fmt.Sprintf(`<textarea id="sis-field-%s" name="%s" class="sis-widget__input sis-widget__input--textarea" rows="4" %s placeholder="%s"></textarea>`,
				field.Name, field.Name, requiredAttr, escapeHTML(field.Placeholder)))

		case "checkbox":
			html.WriteString(fmt.Sprintf(`<label class="sis-widget__checkbox-label"><input type="checkbox" id="sis-field-%s" name="%s" class="sis-widget__input" %s><span class="sis-widget__checkbox-text">%s%s</span></label>`,
				field.Name, field.Name, requiredAttr, escapeHTML(field.Label),
				func() string {
					if field.Required {
						return ` <span class="sis-widget__required">*</span>`
					}
					return ""
				}(),
			))

		case "date":
			html.WriteString(fmt.Sprintf(`<input type="date" id="sis-field-%s" name="%s" class="sis-widget__input" %s>`,
				field.Name, field.Name, requiredAttr))

		case "tel":
			html.WriteString(fmt.Sprintf(`<input type="tel" id="sis-field-%s" name="%s" class="sis-widget__input" %s placeholder="%s">`,
				field.Name, field.Name, requiredAttr, escapeHTML(field.Placeholder)))

		case "email":
			html.WriteString(fmt.Sprintf(`<input type="email" id="sis-field-%s" name="%s" class="sis-widget__input" %s placeholder="%s">`,
				field.Name, field.Name, requiredAttr, escapeHTML(field.Placeholder)))

		default:
			html.WriteString(fmt.Sprintf(`<input type="text" id="sis-field-%s" name="%s" class="sis-widget__input" %s placeholder="%s">`,
				field.Name, field.Name, requiredAttr, escapeHTML(field.Placeholder)))
		}

		html.WriteString(`<span class="sis-widget__field-error" aria-live="polite"></span>`)
		html.WriteString(`</div>`)
	}

	return html.String()
}

// widgetConfigToJSON converts config to JSON string
func widgetConfigToJSON(config *WidgetEmbedConfig) string {
	fieldsJSON := widgetFieldsToJSON(config.Fields)
	return fmt.Sprintf(`{
        "school_slug": "%s",
        "school_name": "%s",
        "school_logo": "%s",
        "theme_color": "%s",
        "text_color": "%s",
        "background_color": "%s",
        "button_position": "%s",
        "button_text": "%s",
        "form_title": "%s",
        "form_subtitle": "%s",
        "submit_button_text": "%s",
        "success_message": "%s",
        "enable_gdpr": %t,
        "enable_recaptcha": %t,
        "enable_analytics": %t,
        "multi_step": %t,
        "auto_open": %t,
        "auto_open_delay": %d,
        "fields": %s
    }`,
		config.SchoolSlug,
		config.SchoolName,
		config.SchoolLogo,
		config.ThemeColor,
		config.TextColor,
		config.BackgroundColor,
		config.ButtonPosition,
		config.ButtonText,
		config.FormTitle,
		config.FormSubtitle,
		config.SubmitButtonText,
		config.SuccessMessage,
		config.EnableGDPR,
		config.EnableRecaptcha,
		config.EnableAnalytics,
		config.MultiStep,
		config.AutoOpen,
		config.AutoOpenDelay,
		fieldsJSON,
	)
}

// widgetFieldsToJSON converts fields to JSON array string
func widgetFieldsToJSON(fields []WidgetField) string {
	if len(fields) == 0 {
		return "[]"
	}

	var parts []string
	for _, f := range fields {
		options := "[]"
		if len(f.Options) > 0 {
			var opts []string
			for _, o := range f.Options {
				opts = append(opts, fmt.Sprintf(`"%s"`, o))
			}
			options = "[" + strings.Join(opts, ",") + "]"
		}

		parts = append(parts, fmt.Sprintf(`{
            "name": "%s",
            "type": "%s",
            "label": "%s",
            "placeholder": "%s",
            "required": %t,
            "validation": "%s",
            "step": %d,
            "options": %s
        }`, f.Name, f.Type, f.Label, f.Placeholder, f.Required, f.Validation, f.Step, options))
	}

	return "[" + strings.Join(parts, ",") + "]"
}

// escapeHTML escapes special HTML characters
func escapeHTML(s string) string {
	s = strings.ReplaceAll(s, `&`, `&amp;`)
	s = strings.ReplaceAll(s, `<`, `&lt;`)
	s = strings.ReplaceAll(s, `>`, `&gt;`)
	s = strings.ReplaceAll(s, `"`, `&quot;`)
	s = strings.ReplaceAll(s, `'`, `&#39;`)
	return s
}
