/**
 * InfixEdu TypeScript Types
 * =========================
 * Type definitions for the InfixEdu-style frontend
 */

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

// ============================================
// User & Auth Types
// ============================================

export interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: Role;
  is_active: boolean;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: string;
  name: string;
  slug: string;
  description?: string;
}

// ============================================
// Menu Types
// ============================================

export interface MenuItem {
  id: string;
  name: string;
  icon: string;
  path?: string;
  parent_id?: string;
  order: number;
  is_active: boolean;
  children?: MenuItem[];
}

// ============================================
// Setup/Base Types
// ============================================

export interface BaseSetup {
  id: string;
  name: string;
  type: string;
  description?: string;
  is_active: boolean;
}

export interface Gender extends BaseSetup {}
export interface Religion extends BaseSetup {}
export interface BloodGroup extends BaseSetup {}
export interface Category extends BaseSetup {}

// ============================================
// Department & Designation
// ============================================

export interface Department {
  id: string;
  name: string;
  code?: string;
  description?: string;
  is_active: boolean;
}

export interface Designation {
  id: string;
  name: string;
  code?: string;
  department_id?: string;
  department?: Department;
  description?: string;
  is_active: boolean;
}

// ============================================
// Student Types
// ============================================

export interface Student {
  id: string;
  student_no: string;
  user_id: string;
  user: User;
  admission_date: string;
  date_of_birth: string;
  gender_id: string;
  gender: BaseSetup;
  blood_group_id?: string;
  blood_group?: BaseSetup;
  religion_id?: string;
  religion?: BaseSetup;
  category_id?: string;
  category?: BaseSetup;
  father_name?: string;
  father_phone?: string;
  father_occupation?: string;
  mother_name?: string;
  mother_phone?: string;
  mother_occupation?: string;
  guardian_name?: string;
  guardian_phone?: string;
  guardian_relation?: string;
  guardian_occupation?: string;
  current_address?: string;
  permanent_address?: string;
  emergency_contact?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentAdmissionForm {
  // Basic Info
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  date_of_birth: string;
  gender_id: string;
  blood_group_id?: string;
  religion_id?: string;
  category_id?: string;
  
  // Admission Info
  admission_date: string;
  student_no?: string;
  
  // Parent Info
  father_name?: string;
  father_phone?: string;
  father_occupation?: string;
  mother_name?: string;
  mother_phone?: string;
  mother_occupation?: string;
  
  // Guardian Info
  guardian_name?: string;
  guardian_phone?: string;
  guardian_relation?: string;
  guardian_occupation?: string;
  
  // Address
  current_address?: string;
  permanent_address?: string;
  emergency_contact?: string;
}

// ============================================
// Staff Types
// ============================================

export interface Staff {
  id: string;
  staff_no: string;
  user_id: string;
  user: User;
  department_id: string;
  department: Department;
  designation_id: string;
  designation: Designation;
  role_id: string;
  role: Role;
  joining_date: string;
  date_of_birth: string;
  gender_id: string;
  gender: BaseSetup;
  blood_group_id?: string;
  blood_group?: BaseSetup;
  religion_id?: string;
  religion?: BaseSetup;
  marital_status?: string;
  qualification?: string;
  experience?: string;
  basic_salary?: number;
  current_address?: string;
  permanent_address?: string;
  emergency_contact?: string;
  emergency_contact_name?: string;
  emergency_contact_relation?: string;
  
  // Bank Info
  bank_name?: string;
  bank_branch?: string;
  account_name?: string;
  account_number?: string;
  ifsc_code?: string;
  
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StaffForm {
  // Basic Info
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  date_of_birth: string;
  gender_id: string;
  blood_group_id?: string;
  religion_id?: string;
  marital_status?: string;
  
  // Employment Info
  staff_no?: string;
  department_id: string;
  designation_id: string;
  role_id: string;
  joining_date: string;
  qualification?: string;
  experience?: string;
  basic_salary?: number;
  
  // Address
  current_address?: string;
  permanent_address?: string;
  emergency_contact?: string;
  emergency_contact_name?: string;
  emergency_contact_relation?: string;
  
  // Bank Info
  bank_name?: string;
  bank_branch?: string;
  account_name?: string;
  account_number?: string;
  ifsc_code?: string;
}

// ============================================
// Tab Types
// ============================================

export interface Tab {
  id: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

// ============================================
// Form Field Types
// ============================================

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'date' | 'textarea' | 'select';
  placeholder?: string;
  required?: boolean;
  options?: SelectOption[];
  disabled?: boolean;
  hint?: string;
}

// ============================================
// Table Types
// ============================================

export interface TableColumn {
  key: string;
  header: string;
  width?: string;
  sortable?: boolean;
  render?: (row: any) => React.ReactNode;
}

export interface TableAction {
  icon: string;
  label: string;
  onClick: (row: any) => void;
  variant?: 'primary' | 'danger' | 'warning' | 'info';
}

// ============================================
// Toast Types
// ============================================

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

// ============================================
// Dashboard Types
// ============================================

export interface DashboardStats {
  total_students: number;
  total_staff: number;
  total_teachers: number;
  total_parents: number;
  pending_fees: number;
  today_attendance: number;
}

export interface RecentActivity {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'admission' | 'attendance' | 'fee' | 'exam' | 'general';
}
