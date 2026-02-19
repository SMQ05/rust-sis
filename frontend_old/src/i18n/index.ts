import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import enTranslations from './locales/en.json'
import esTranslations from './locales/es.json'
import frTranslations from './locales/fr.json'
import arTranslations from './locales/ar.json'
import urTranslations from './locales/ur.json'

const resources = {
    en: {
        translation: enTranslations,
    },
    es: {
        translation: esTranslations,
    },
    fr: {
        translation: frTranslations,
    },
    ar: {
        translation: arTranslations,
    },
    ur: {
        translation: urTranslations,
    },
}

// List of RTL languages
export const RTL_LANGUAGES = ['ar', 'ur']

// Language names for display
export const LANGUAGE_NAMES: Record<string, string> = {
    en: 'English',
    es: 'Español',
    fr: 'Français',
    ar: 'العربية',
    ur: 'اردو',
}

// Language flags/icons
export const LANGUAGE_FLAGS: Record<string, string> = {
    en: '🇺🇸',
    es: '🇪🇸',
    fr: '🇫🇷',
    ar: '🇸🇦',
    ur: '🇵🇰',
}

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        fallbackLng: 'en',
        debug: false,

        interpolation: {
            escapeValue: false, // React already escapes values
        },

        detection: {
            order: ['localStorage', 'querystring', 'navigator', 'htmlTag'],
            lookupQuerystring: 'lng',
            lookupLocalStorage: 'i18nextLng',
            caches: ['localStorage'],
        },

        react: {
            useSuspense: false,
        },
    })

// Function to set document direction based on language
export const setDocumentDirection = (language: string) => {
    const direction = RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr'
    document.documentElement.dir = direction
    document.documentElement.lang = language
}

// Listen for language changes and update document direction
i18n.on('languageChanged', (lng) => {
    setDocumentDirection(lng)
})

// Set initial direction
setDocumentDirection(i18n.language || 'en')

export default i18n
