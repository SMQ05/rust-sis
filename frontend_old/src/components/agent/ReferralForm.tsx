import { useState } from 'react'
import './ReferralForm.css'

interface ReferralFormData {
    studentFirstName: string
    studentLastName: string
    studentEmail: string
    studentPhone: string
    gradeApplying: string
    academicYear: string
    parentName: string
    parentEmail: string
    parentPhone: string
    notes: string
}

interface ReferralFormProps {
    onSubmit: (data: ReferralFormData) => Promise<void>
    onCancel?: () => void
    referralCode?: string
    availableGrades?: string[]
    availableYears?: string[]
}

const DEFAULT_GRADES = [
    'Pre-K', 'Kindergarten',
    'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
    'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9',
    'Grade 10', 'Grade 11', 'Grade 12'
]

const DEFAULT_YEARS = [
    '2025-2026',
    '2026-2027',
    '2027-2028'
]

export default function ReferralForm({
    onSubmit,
    onCancel,
    referralCode,
    availableGrades = DEFAULT_GRADES,
    availableYears = DEFAULT_YEARS
}: ReferralFormProps) {
    const [formData, setFormData] = useState<ReferralFormData>({
        studentFirstName: '',
        studentLastName: '',
        studentEmail: '',
        studentPhone: '',
        gradeApplying: '',
        academicYear: availableYears[0] || '',
        parentName: '',
        parentEmail: '',
        parentPhone: '',
        notes: ''
    })
    const [errors, setErrors] = useState<Partial<Record<keyof ReferralFormData, string>>>({})
    const [submitting, setSubmitting] = useState(false)
    const [copied, setCopied] = useState(false)

    const validate = (): boolean => {
        const newErrors: Partial<Record<keyof ReferralFormData, string>> = {}

        if (!formData.studentFirstName.trim()) {
            newErrors.studentFirstName = 'First name is required'
        }
        if (!formData.studentLastName.trim()) {
            newErrors.studentLastName = 'Last name is required'
        }
        if (!formData.gradeApplying) {
            newErrors.gradeApplying = 'Grade is required'
        }
        if (!formData.academicYear) {
            newErrors.academicYear = 'Academic year is required'
        }
        if (formData.studentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.studentEmail)) {
            newErrors.studentEmail = 'Invalid email format'
        }
        if (formData.parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.parentEmail)) {
            newErrors.parentEmail = 'Invalid email format'
        }

        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!validate()) return

        setSubmitting(true)
        try {
            await onSubmit(formData)
            // Reset form after successful submission
            setFormData({
                studentFirstName: '',
                studentLastName: '',
                studentEmail: '',
                studentPhone: '',
                gradeApplying: '',
                academicYear: availableYears[0] || '',
                parentName: '',
                parentEmail: '',
                parentPhone: '',
                notes: ''
            })
        } finally {
            setSubmitting(false)
        }
    }

    const handleChange = (field: keyof ReferralFormData, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }))
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: undefined }))
        }
    }

    const copyReferralLink = () => {
        if (referralCode) {
            const link = `${window.location.origin}?ref=${referralCode}`
            navigator.clipboard.writeText(link)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    return (
        <div className="referral-form-container">
            <div className="form-header">
                <h3>Submit New Referral</h3>
                <p>Enter the student and parent information below</p>
            </div>

            {referralCode && (
                <div className="referral-code-section">
                    <div className="referral-code-display">
                        <span className="code-label">Your Referral Code:</span>
                        <code className="code-value">{referralCode}</code>
                        <button 
                            className="btn-copy"
                            onClick={copyReferralLink}
                            title="Copy referral link"
                        >
                            {copied ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"></path>
                                </svg>
                            )}
                        </button>
                    </div>
                    <p className="code-hint">
                        Share this code or the referral link with prospective families
                    </p>
                </div>
            )}

            <form onSubmit={handleSubmit} className="referral-form">
                <div className="form-section">
                    <h4>
                        <span className="section-icon">👨‍🎓</span>
                        Student Information
                    </h4>
                    
                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="studentFirstName">
                                First Name <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="studentFirstName"
                                value={formData.studentFirstName}
                                onChange={(e) => handleChange('studentFirstName', e.target.value)}
                                placeholder="Enter student's first name"
                                className={errors.studentFirstName ? 'error' : ''}
                            />
                            {errors.studentFirstName && (
                                <span className="error-message">{errors.studentFirstName}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="studentLastName">
                                Last Name <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="studentLastName"
                                value={formData.studentLastName}
                                onChange={(e) => handleChange('studentLastName', e.target.value)}
                                placeholder="Enter student's last name"
                                className={errors.studentLastName ? 'error' : ''}
                            />
                            {errors.studentLastName && (
                                <span className="error-message">{errors.studentLastName}</span>
                            )}
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="studentEmail">
                                Email
                            </label>
                            <input
                                type="email"
                                id="studentEmail"
                                value={formData.studentEmail}
                                onChange={(e) => handleChange('studentEmail', e.target.value)}
                                placeholder="student@example.com"
                                className={errors.studentEmail ? 'error' : ''}
                            />
                            {errors.studentEmail && (
                                <span className="error-message">{errors.studentEmail}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="studentPhone">
                                Phone
                            </label>
                            <input
                                type="tel"
                                id="studentPhone"
                                value={formData.studentPhone}
                                onChange={(e) => handleChange('studentPhone', e.target.value)}
                                placeholder="+1 (555) 123-4567"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="gradeApplying">
                                Grade Applying For <span className="required">*</span>
                            </label>
                            <select
                                id="gradeApplying"
                                value={formData.gradeApplying}
                                onChange={(e) => handleChange('gradeApplying', e.target.value)}
                                className={errors.gradeApplying ? 'error' : ''}
                            >
                                <option value="">Select a grade</option>
                                {availableGrades.map(grade => (
                                    <option key={grade} value={grade}>{grade}</option>
                                ))}
                            </select>
                            {errors.gradeApplying && (
                                <span className="error-message">{errors.gradeApplying}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="academicYear">
                                Academic Year <span className="required">*</span>
                            </label>
                            <select
                                id="academicYear"
                                value={formData.academicYear}
                                onChange={(e) => handleChange('academicYear', e.target.value)}
                                className={errors.academicYear ? 'error' : ''}
                            >
                                {availableYears.map(year => (
                                    <option key={year} value={year}>{year}</option>
                                ))}
                            </select>
                            {errors.academicYear && (
                                <span className="error-message">{errors.academicYear}</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="form-section">
                    <h4>
                        <span className="section-icon">👨‍👩‍👧‍👦</span>
                        Parent/Guardian Information
                    </h4>
                    
                    <div className="form-row">
                        <div className="form-group full-width">
                            <label htmlFor="parentName">
                                Parent/Guardian Name
                            </label>
                            <input
                                type="text"
                                id="parentName"
                                value={formData.parentName}
                                onChange={(e) => handleChange('parentName', e.target.value)}
                                placeholder="Enter parent's full name"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="parentEmail">
                                Parent Email
                            </label>
                            <input
                                type="email"
                                id="parentEmail"
                                value={formData.parentEmail}
                                onChange={(e) => handleChange('parentEmail', e.target.value)}
                                placeholder="parent@example.com"
                                className={errors.parentEmail ? 'error' : ''}
                            />
                            {errors.parentEmail && (
                                <span className="error-message">{errors.parentEmail}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="parentPhone">
                                Parent Phone
                            </label>
                            <input
                                type="tel"
                                id="parentPhone"
                                value={formData.parentPhone}
                                onChange={(e) => handleChange('parentPhone', e.target.value)}
                                placeholder="+1 (555) 123-4567"
                            />
                        </div>
                    </div>
                </div>

                <div className="form-section">
                    <h4>
                        <span className="section-icon">📝</span>
                        Additional Notes
                    </h4>
                    
                    <div className="form-group full-width">
                        <label htmlFor="notes">
                            Notes/Comments
                        </label>
                        <textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => handleChange('notes', e.target.value)}
                            placeholder="Any additional information about the student or family..."
                            rows={4}
                        />
                    </div>
                </div>

                <div className="form-actions">
                    {onCancel && (
                        <button
                            type="button"
                            className="btn-cancel"
                            onClick={onCancel}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        type="submit"
                        className="btn-submit"
                        disabled={submitting}
                    >
                        {submitting ? (
                            <>
                                <span className="spinner"></span>
                                Submitting...
                            </>
                        ) : (
                            <>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14"></path>
                                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                                </svg>
                                Submit Referral
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    )
}
