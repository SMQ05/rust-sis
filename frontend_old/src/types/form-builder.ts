export type FieldType =
    | 'text'
    | 'textarea'
    | 'email'
    | 'phone'
    | 'number'
    | 'date'
    | 'select'
    | 'radio'
    | 'checkbox'
    | 'checkboxes'
    | 'file'
    | 'section'

export interface ValidationRule {
    type: 'required' | 'min' | 'max' | 'minLength' | 'maxLength' | 'pattern' | 'email' | 'phone'
    value?: number | string | boolean
    message?: string
}

export interface ConditionalLogic {
    fieldId: string
    operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'is_empty' | 'is_not_empty'
    value?: string | string[] | boolean
}

export interface FormField {
    id: string
    type: FieldType
    label: string
    placeholder?: string
    helpText?: string
    required: boolean
    options?: string[] // For select, radio, checkboxes
    validation?: ValidationRule[]
    conditional?: ConditionalLogic
    defaultValue?: string | string[] | boolean
    order: number
    config?: {
        min?: number
        max?: number
        step?: number
        accept?: string // For file uploads
        multiple?: boolean
    }
}

export interface FormTemplate {
    id?: string
    name: string
    description?: string
    fields: FormField[]
    isActive: boolean
    schoolId?: string
    createdAt?: string
    updatedAt?: string
    createdBy?: string
}

export interface FormBuilderState {
    template: FormTemplate
    selectedFieldId: string | null
    history: FormTemplate[]
    historyIndex: number
    isDirty: boolean
}

export interface FieldCategory {
    name: string
    icon: string
    fields: FieldTypeDefinition[]
}

export interface FieldTypeDefinition {
    type: FieldType
    label: string
    icon: string
    description: string
    defaultConfig?: Partial<FormField>
}
