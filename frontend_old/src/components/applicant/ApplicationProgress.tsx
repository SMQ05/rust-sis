import './ApplicationProgress.css'

interface Step {
    id: string
    label: string
    description: string
    icon: string
    completed: boolean
    current: boolean
}

interface ApplicationProgressProps {
    steps: Step[]
    currentStep: number
    onStepClick?: (stepIndex: number) => void
}

export default function ApplicationProgress({ steps, currentStep, onStepClick }: ApplicationProgressProps) {
    const progressPercentage = ((currentStep) / (steps.length - 1)) * 100

    return (
        <div className="application-progress">
            <div className="progress-header">
                <h3>Application Progress</h3>
                <span className="progress-percentage">{Math.round((steps.filter(s => s.completed).length / steps.length) * 100)}% Complete</span>
            </div>

            <div className="progress-bar-container">
                <div 
                    className="progress-bar-fill" 
                    style={{ width: `${progressPercentage}%` }}
                />
            </div>

            <div className="progress-steps">
                {steps.map((step, index) => (
                    <div
                        key={step.id}
                        className={`progress-step ${step.completed ? 'completed' : ''} ${step.current ? 'current' : ''} ${index < currentStep ? 'passed' : ''}`}
                        onClick={() => onStepClick?.(index)}
                        style={{ cursor: onStepClick ? 'pointer' : 'default' }}
                    >
                        <div className="step-circle">
                            {step.completed ? (
                                <svg className="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                </svg>
                            ) : step.current ? (
                                <span className="current-dot"></span>
                            ) : (
                                <span className="step-number">{index + 1}</span>
                            )}
                        </div>
                        <div className="step-content">
                            <span className="step-icon">{step.icon}</span>
                            <span className="step-label">{step.label}</span>
                            <span className="step-description">{step.description}</span>
                        </div>
                        {index < steps.length - 1 && (
                            <div className={`step-connector ${step.completed ? 'completed' : ''}`} />
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}
