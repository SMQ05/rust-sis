import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { applicationsApi } from '../utils/api'
import { useAutosave, useLoadAutosave, formatLastSaved } from '../hooks/useAutosave'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { RTL_LANGUAGES } from '../i18n'
import './EnrollmentWizard.css'

type WizardStep = 'student' | 'guardian' | 'documents' | 'review' | 'payment' | 'confirmation'

interface FormData {
    // Student
    student_first_name: string
    student_last_name: string
    student_dob: string
    student_gender: string
    grade_applying: string
    previous_school: string
    // Guardian
    guardian_first_name: string
    guardian_last_name: string
    guardian_email: string
    guardian_phone: string
    guardian_relationship: string
    address: string
    city: string
    state: string
    zip_code: string
    // Emergency Contact
    emergency_name: string
    emergency_phone: string
    emergency_relationship: string
}

const initialFormData: FormData = {
    student_first_name: '',
    student_last_name: '',
    student_dob: '',
    student_gender: '',
    grade_applying: '',
    previous_school: '',
    guardian_first_name: '',
    guardian_last_name: '',
    guardian_email: '',
    guardian_phone: '',
    guardian_relationship: '',
    address: '',
    city: '',
    state: '',
    zip_code: '',
    emergency_name: '',
    emergency_phone: '',
    emergency_relationship: '',
}

const AUTOSAVE_KEY = 'enrollment_wizard'

export default function EnrollmentWizard() {
    const { t, i18n } = useTranslation()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const leadId = searchParams.get('lead_id')

    const [currentStep, setCurrentStep] = useState<WizardStep>('student')
    const [formData, setFormData] = useState<FormData>(initialFormData)
    const [applicationId, setApplicationId] = useState<string | null>(null)
    const [documents, setDocuments] = useState<File[]>([])
    const [showResumeDialog, setShowResumeDialog] = useState(false)

    // Load autosaved data on mount
    const { data: savedData, timestamp: savedTimestamp, hasLoaded, clearAutosave } =
        useLoadAutosave<{ formData: FormData; currentStep: WizardStep; applicationId: string | null }>(AUTOSAVE_KEY)

    // Check for saved progress on mount
    useEffect(() => {
        if (hasLoaded && savedData && savedTimestamp) {
            // Only show resume dialog if data is less than 7 days old
            const oneWeek = 7 * 24 * 60 * 60 * 1000
            if (Date.now() - savedTimestamp < oneWeek) {
                setShowResumeDialog(true)
            } else {
                // Clear old autosave
                clearAutosave()
            }
        }
    }, [hasLoaded, savedData, savedTimestamp, clearAutosave])

    // Setup autosave
    const autosaveData = {
        formData,
        currentStep,
        applicationId,
    }
    const { lastSaved, save: triggerSave } = useAutosave(autosaveData, AUTOSAVE_KEY, 30000, !showResumeDialog)

    // Update document direction when language changes
    useEffect(() => {
        const lang = i18n.language?.split('-')[0] || 'en'
        const direction = RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr'
        document.documentElement.dir = direction
        document.documentElement.lang = lang
    }, [i18n.language])

    // Save on step change
    useEffect(() => {
        if (!showResumeDialog) {
            triggerSave(currentStep)
        }
    }, [currentStep, showResumeDialog, triggerSave])

    const handleResume = () => {
        if (savedData) {
            setFormData(savedData.formData)
            setCurrentStep(savedData.currentStep)
            if (savedData.applicationId) {
                setApplicationId(savedData.applicationId)
            }
        }
        setShowResumeDialog(false)
    }

    const handleStartNew = () => {
        clearAutosave()
        setShowResumeDialog(false)
    }

    const createMutation = useMutation({
        mutationFn: (data: { lead_id: string; form_data: FormData }) =>
            applicationsApi.create(data.lead_id, data.form_data),
        onSuccess: (data) => {
            setApplicationId(data.id)
        },
    })

    const submitMutation = useMutation({
        mutationFn: (id: string) => applicationsApi.submit(id),
        onSuccess: () => {
            setCurrentStep('confirmation')
            // Clear autosave on successful submission
            clearAutosave()
        },
    })

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setDocuments(prev => [...prev, ...Array.from(e.target.files!)])
        }
    }

    const handleNext = async () => {
        const stepIndex = STEPS.findIndex(s => s.id === currentStep)

        // If on student step and no application yet, create one
        if (currentStep === 'student' && !applicationId && leadId) {
            createMutation.mutate({ lead_id: leadId, form_data: formData })
        }

        // Move to next step
        if (stepIndex < STEPS.length - 1) {
            setCurrentStep(STEPS[stepIndex + 1].id)
        }
    }

    const handleBack = () => {
        const stepIndex = STEPS.findIndex(s => s.id === currentStep)
        if (stepIndex > 0) {
            setCurrentStep(STEPS[stepIndex - 1].id)
        }
    }

    const handleSubmit = () => {
        if (applicationId) {
            submitMutation.mutate(applicationId)
        }
    }

    // Define STEPS with static icons, labels will use translation key
    const STEPS: { id: WizardStep; labelKey: string; icon: string }[] = [
        { id: 'student', labelKey: 'wizard.step_student', icon: '👤' },
        { id: 'guardian', labelKey: 'wizard.step_guardian', icon: '👨‍👩‍👧' },
        { id: 'documents', labelKey: 'wizard.step_documents', icon: '📄' },
        { id: 'review', labelKey: 'wizard.step_review', icon: '👁️' },
        { id: 'payment', labelKey: 'wizard.step_payment', icon: '💳' },
        { id: 'confirmation', labelKey: 'wizard.step_confirmation', icon: '✅' },
    ]

    const stepIndex = STEPS.findIndex(s => s.id === currentStep)
    const progress = ((stepIndex + 1) / STEPS.length) * 100

    // Get document info with translations
    const getDocumentInfo = (type: string) => {
        switch (type) {
            case 'birth_cert':
                return { name: t('documents.birth_cert'), desc: t('documents.birth_cert_desc'), icon: '📋' }
            case 'transcript':
                return { name: t('documents.transcript'), desc: t('documents.transcript_desc'), icon: '📚' }
            case 'photo':
                return { name: t('documents.photo'), desc: t('documents.photo_desc'), icon: '📷' }
            case 'immunization':
                return { name: t('documents.immunization'), desc: t('documents.immunization_desc'), icon: '💉' }
            default:
                return { name: '', desc: '', icon: '📄' }
        }
    }

    return (
        <div className="enrollment-wizard">
            {/* Resume Dialog */}
            {showResumeDialog && savedTimestamp && (
                <div className="resume-dialog-overlay">
                    <div className="resume-dialog">
                        <h3>{t('wizard.resume_application')}</h3>
                        <p>
                            {t('wizard.saved_progress_found', {
                                date: new Date(savedTimestamp).toLocaleDateString(),
                            })}
                        </p>
                        <div className="resume-dialog-actions">
                            <button className="btn btn-secondary" onClick={handleStartNew}>
                                {t('buttons.start_new')}
                            </button>
                            <button className="btn btn-primary" onClick={handleResume}>
                                {t('buttons.resume')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="wizard-header">
                <div className="header-top">
                    <h1>{t('wizard.title')}</h1>
                    <LanguageSwitcher />
                </div>
                <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <div className="step-indicators">
                    {STEPS.map((step, index) => (
                        <div
                            key={step.id}
                            className={`step-indicator ${index <= stepIndex ? 'active' : ''} ${index < stepIndex ? 'completed' : ''}`}
                        >
                            <span className="step-icon">{step.icon}</span>
                            <span className="step-label">{t(step.labelKey)}</span>
                        </div>
                    ))}
                </div>
                {lastSaved && (
                    <div className="autosave-status">
                        <span className="autosave-indicator">💾</span>
                        <span className="autosave-text">
                            {t('wizard.last_saved', { time: formatLastSaved(lastSaved.getTime()) })}
                        </span>
                    </div>
                )}
            </header>

            <main className="wizard-content">
                {currentStep === 'student' && (
                    <section className="wizard-section">
                        <h2>{t('form.student_info')}</h2>
                        <div className="form-grid">
                            <div className="form-group">
                                <label>{t('form.first_name')} *</label>
                                <input
                                    type="text"
                                    name="student_first_name"
                                    value={formData.student_first_name}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.last_name')} *</label>
                                <input
                                    type="text"
                                    name="student_last_name"
                                    value={formData.student_last_name}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.date_of_birth')} *</label>
                                <input
                                    type="date"
                                    name="student_dob"
                                    value={formData.student_dob}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.gender')}</label>
                                <select name="student_gender" value={formData.student_gender} onChange={handleInputChange}>
                                    <option value="">{t('form.select')}</option>
                                    <option value="male">{t('gender.male')}</option>
                                    <option value="female">{t('gender.female')}</option>
                                    <option value="other">{t('gender.other')}</option>
                                    <option value="prefer_not_to_say">{t('gender.prefer_not_to_say')}</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>{t('form.grade_applying')} *</label>
                                <select name="grade_applying" value={formData.grade_applying} onChange={handleInputChange} required>
                                    <option value="">{t('form.select')}</option>
                                    <option value="Pre-K">{t('grades.pre_k')}</option>
                                    <option value="Kindergarten">{t('grades.kindergarten')}</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                                        <option key={g} value={`Grade ${g}`}>{t('grades.grade', { number: g })}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>{t('form.previous_school')}</label>
                                <input
                                    type="text"
                                    name="previous_school"
                                    value={formData.previous_school}
                                    onChange={handleInputChange}
                                    placeholder={t('form.previous_school')}
                                />
                            </div>
                        </div>
                    </section>
                )}

                {currentStep === 'guardian' && (
                    <section className="wizard-section">
                        <h2>{t('form.guardian_info')}</h2>
                        <div className="form-grid">
                            <div className="form-group">
                                <label>{t('form.first_name')} *</label>
                                <input
                                    type="text"
                                    name="guardian_first_name"
                                    value={formData.guardian_first_name}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.last_name')} *</label>
                                <input
                                    type="text"
                                    name="guardian_last_name"
                                    value={formData.guardian_last_name}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.email')} *</label>
                                <input
                                    type="email"
                                    name="guardian_email"
                                    value={formData.guardian_email}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.phone')} *</label>
                                <input
                                    type="tel"
                                    name="guardian_phone"
                                    value={formData.guardian_phone}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.relationship')} *</label>
                                <select name="guardian_relationship" value={formData.guardian_relationship} onChange={handleInputChange} required>
                                    <option value="">{t('form.select')}</option>
                                    <option value="mother">{t('relationship.mother')}</option>
                                    <option value="father">{t('relationship.father')}</option>
                                    <option value="guardian">{t('relationship.guardian')}</option>
                                    <option value="grandparent">{t('relationship.grandparent')}</option>
                                    <option value="other">{t('relationship.other')}</option>
                                </select>
                            </div>
                            <div className="form-group full-width">
                                <label>{t('form.address')} *</label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.city')} *</label>
                                <input
                                    type="text"
                                    name="city"
                                    value={formData.city}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.state')} *</label>
                                <input
                                    type="text"
                                    name="state"
                                    value={formData.state}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.zip_code')} *</label>
                                <input
                                    type="text"
                                    name="zip_code"
                                    value={formData.zip_code}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                        </div>

                        <h3>{t('form.emergency_contact')}</h3>
                        <div className="form-grid">
                            <div className="form-group">
                                <label>{t('form.name')} *</label>
                                <input
                                    type="text"
                                    name="emergency_name"
                                    value={formData.emergency_name}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.phone')} *</label>
                                <input
                                    type="tel"
                                    name="emergency_phone"
                                    value={formData.emergency_phone}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>{t('form.relationship')} *</label>
                                <input
                                    type="text"
                                    name="emergency_relationship"
                                    value={formData.emergency_relationship}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                        </div>
                    </section>
                )}

                {currentStep === 'documents' && (
                    <section className="wizard-section">
                        <h2>{t('documents.title')}</h2>
                        <p className="section-description">{t('documents.description')}</p>

                        <div className="document-list">
                            {(['birth_cert', 'transcript', 'photo', 'immunization'] as const).map((docType) => {
                                const info = getDocumentInfo(docType)
                                return (
                                    <div className="document-item" key={docType}>
                                        <div className="document-info">
                                            <span className="document-icon">{info.icon}</span>
                                            <div>
                                                <strong>{info.name}</strong>
                                                <span>{info.desc}</span>
                                            </div>
                                        </div>
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
                                    </div>
                                )
                            })}
                        </div>

                        {documents.length > 0 && (
                            <div className="uploaded-files">
                                <h4>{t('documents.uploaded_files', { count: documents.length })}</h4>
                                <ul>
                                    {documents.map((file, index) => (
                                        <li key={index}>
                                            <span>{file.name}</span>
                                            <span className="file-size">{t('documents.file_size', { size: (file.size / 1024).toFixed(1) })}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </section>
                )}

                {currentStep === 'review' && (
                    <section className="wizard-section">
                        <h2>{t('review.title')}</h2>
                        <div className="review-sections">
                            <div className="review-card">
                                <h3>{t('review.student_section')}</h3>
                                <dl>
                                    <dt>{t('form.name')}</dt>
                                    <dd>{formData.student_first_name} {formData.student_last_name}</dd>
                                    <dt>{t('form.date_of_birth')}</dt>
                                    <dd>{formData.student_dob}</dd>
                                    <dt>{t('form.grade_applying')}</dt>
                                    <dd>{formData.grade_applying}</dd>
                                </dl>
                            </div>
                            <div className="review-card">
                                <h3>{t('review.guardian_section')}</h3>
                                <dl>
                                    <dt>{t('form.name')}</dt>
                                    <dd>{formData.guardian_first_name} {formData.guardian_last_name}</dd>
                                    <dt>{t('form.email')}</dt>
                                    <dd>{formData.guardian_email}</dd>
                                    <dt>{t('form.phone')}</dt>
                                    <dd>{formData.guardian_phone}</dd>
                                </dl>
                            </div>
                            <div className="review-card">
                                <h3>{t('review.documents_section')}</h3>
                                <p>{t('review.files_uploaded', { count: documents.length })}</p>
                            </div>
                        </div>
                    </section>
                )}

                {currentStep === 'payment' && (
                    <section className="wizard-section">
                        <h2>{t('payment.title')}</h2>
                        <div className="payment-summary">
                            <div className="fee-item">
                                <span>{t('payment.processing_fee')}</span>
                                <span className="fee-amount">{t('payment.amount', { amount: '50.00' })}</span>
                            </div>
                            <div className="fee-total">
                                <span>{t('payment.total')}</span>
                                <span className="fee-amount">{t('payment.amount', { amount: '50.00' })}</span>
                            </div>
                        </div>
                        <div className="payment-form">
                            <p className="payment-notice">
                                {t('payment.secure_payment')}
                                <br />
                                {t('review.confirm_submit')}
                            </p>
                        </div>
                    </section>
                )}

                {currentStep === 'confirmation' && (
                    <section className="wizard-section confirmation">
                        <div className="confirmation-icon">{t('confirmation.celebration')}</div>
                        <h2>{t('confirmation.title')}</h2>
                        <p>{t('confirmation.success_message')}</p>
                        <p>{t('confirmation.application_id')}: <strong>{applicationId}</strong></p>
                        <p className="confirmation-message">
                            {t('confirmation.review_message')}
                        </p>
                        <button className="btn btn-primary" onClick={() => navigate('/leads')}>
                            {t('confirmation.back_to_leads')}
                        </button>
                    </section>
                )}
            </main>

            {currentStep !== 'confirmation' && (
                <footer className="wizard-footer">
                    <button
                        className="btn btn-secondary"
                        onClick={handleBack}
                        disabled={stepIndex === 0}
                    >
                        {t('buttons.back')}
                    </button>
                    {currentStep === 'payment' ? (
                        <button
                            className="btn btn-primary"
                            onClick={handleSubmit}
                            disabled={submitMutation.isPending}
                        >
                            {submitMutation.isPending ? `${t('buttons.submit')}...` : t('buttons.submit')}
                        </button>
                    ) : (
                        <button
                            className="btn btn-primary"
                            onClick={handleNext}
                            disabled={createMutation.isPending}
                        >
                            {createMutation.isPending ? `${t('buttons.continue')}...` : t('buttons.continue')}
                        </button>
                    )}
                </footer>
            )}
        </div>
    )
}
