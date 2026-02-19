import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGE_NAMES, LANGUAGE_FLAGS, RTL_LANGUAGES } from '../i18n'
import './LanguageSwitcher.css'

const languages = ['en', 'es', 'fr', 'ar', 'ur'] as const

type Language = (typeof languages)[number]

export default function LanguageSwitcher() {
    const { i18n, t } = useTranslation()
    const [isOpen, setIsOpen] = useState(false)
    const dropdownRef = useRef<HTMLDivElement>(null)
    const currentLanguage = (i18n.language?.split('-')[0] || 'en') as Language

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [])

    const handleLanguageChange = (language: Language) => {
        if (language !== currentLanguage) {
            i18n.changeLanguage(language)
            // Update document direction for RTL languages
            const direction = RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr'
            document.documentElement.dir = direction
            document.documentElement.lang = language
        }
        setIsOpen(false)
    }

    const toggleDropdown = () => {
        setIsOpen(!isOpen)
    }

    return (
        <div className="language-switcher" ref={dropdownRef}>
            <button
                className="language-button"
                onClick={toggleDropdown}
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                aria-label={t('language.select')}
                title={t('language.select')}
            >
                <span className="language-flag">{LANGUAGE_FLAGS[currentLanguage]}</span>
                <span className="language-name">{LANGUAGE_NAMES[currentLanguage]}</span>
                <span className={`dropdown-arrow ${isOpen ? 'open' : ''}`}>▼</span>
            </button>

            {isOpen && (
                <ul
                    className="language-dropdown"
                    role="listbox"
                    aria-label={t('language.select')}
                >
                    {languages.map((lang) => (
                        <li
                            key={lang}
                            role="option"
                            aria-selected={lang === currentLanguage}
                            className={`language-option ${lang === currentLanguage ? 'active' : ''}`}
                            onClick={() => handleLanguageChange(lang)}
                            dir={RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr'}
                        >
                            <span className="language-flag">{LANGUAGE_FLAGS[lang]}</span>
                            <span className="language-name">{LANGUAGE_NAMES[lang]}</span>
                            {lang === currentLanguage && (
                                <span className="check-mark">✓</span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
