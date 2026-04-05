"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  User,
  Briefcase,
  MapPin,
  CreditCard,
  Building,
  Award,
  Save,
} from "lucide-react";
import {
  WhiteBox,
  TabNav,
  TabContent,
  PrimaryInput,
  PrimaryEmailInput,
  PrimaryDateInput,
  PrimarySelect,
  PrimaryTextarea,
  FormActions,
  SectionTitle,
} from "@/components/infix";
import {
  useGenders,
  useBloodGroups,
  useReligions,
  useDepartments,
  useDesignations,
  useRoles,
  useNextStaffNo,
  useCreateStaff,
} from "@/hooks/useInfixData";

// ============================================
// Tab Configuration
// ============================================

const tabs = [
  { id: "basic", label: "Basic Info", icon: <User size={16} /> },
  { id: "employment", label: "Employment", icon: <Briefcase size={16} /> },
  { id: "address", label: "Address", icon: <MapPin size={16} /> },
  { id: "bank", label: "Bank Info", icon: <CreditCard size={16} /> },
];

// ============================================
// Form Data Type
// ============================================

interface StaffFormData {
  // Basic Info
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender_id: string;
  blood_group_id: string;
  religion_id: string;
  marital_status: string;
  
  // Employment Info
  staff_no: string;
  department_id: string;
  designation_id: string;
  role_id: string;
  joining_date: string;
  qualification: string;
  experience: string;
  basic_salary: string;
  
  // Address
  current_address: string;
  permanent_address: string;
  emergency_contact: string;
  emergency_contact_name: string;
  emergency_contact_relation: string;
  
  // Bank Info
  bank_name: string;
  bank_branch: string;
  account_name: string;
  account_number: string;
  ifsc_code: string;
}

const initialFormData: StaffFormData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  date_of_birth: "",
  gender_id: "",
  blood_group_id: "",
  religion_id: "",
  marital_status: "",
  staff_no: "",
  department_id: "",
  designation_id: "",
  role_id: "",
  joining_date: new Date().toISOString().split("T")[0],
  qualification: "",
  experience: "",
  basic_salary: "",
  current_address: "",
  permanent_address: "",
  emergency_contact: "",
  emergency_contact_name: "",
  emergency_contact_relation: "",
  bank_name: "",
  bank_branch: "",
  account_name: "",
  account_number: "",
  ifsc_code: "",
};

// ============================================
// Marital Status Options
// ============================================

const maritalStatusOptions = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widowed", label: "Widowed" },
];

// ============================================
// Main Page Component
// ============================================

export default function AddStaffPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("basic");
  const [formData, setFormData] = useState<StaffFormData>(initialFormData);
  const [errors, setErrors] = useState<Partial<Record<keyof StaffFormData, string>>>({});

  // API hooks
  const { data: genders, isLoading: gendersLoading } = useGenders();
  const { data: bloodGroups, isLoading: bloodGroupsLoading } = useBloodGroups();
  const { data: religions, isLoading: religionsLoading } = useReligions();
  const { data: departments, isLoading: departmentsLoading } = useDepartments();
  const { data: designations, isLoading: designationsLoading } = useDesignations();
  const { data: roles, isLoading: rolesLoading } = useRoles();
  const { data: nextStaffNo, isLoading: staffNoLoading } = useNextStaffNo();
  const createStaff = useCreateStaff();

  // Set staff number when loaded
  useEffect(() => {
    if (nextStaffNo && !formData.staff_no) {
      setFormData((prev) => ({ ...prev, staff_no: nextStaffNo }));
    }
  }, [nextStaffNo]);

  // Handle input change
  const handleChange = (field: keyof StaffFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when field is changed
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof StaffFormData, string>> = {};

    // Basic Info validation
    if (!formData.first_name.trim()) {
      newErrors.first_name = "First name is required";
    }
    if (!formData.last_name.trim()) {
      newErrors.last_name = "Last name is required";
    }
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }
    if (!formData.date_of_birth) {
      newErrors.date_of_birth = "Date of birth is required";
    }
    if (!formData.gender_id) {
      newErrors.gender_id = "Gender is required";
    }

    // Employment Info validation
    if (!formData.department_id) {
      newErrors.department_id = "Department is required";
    }
    if (!formData.designation_id) {
      newErrors.designation_id = "Designation is required";
    }
    if (!formData.role_id) {
      newErrors.role_id = "Role is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    // Convert basic_salary to number
    const submitData = {
      ...formData,
      basic_salary: formData.basic_salary ? parseFloat(formData.basic_salary) : undefined,
    };

    try {
      await createStaff.mutateAsync(submitData);
      // Reset form after successful creation
      setFormData(initialFormData);
      setActiveTab("basic");
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  // Handle cancel
  const handleCancel = () => {
    router.push("/infix/admin/hr/staff");
  };

  // Convert API data to select options
  const genderOptions = genders?.map((g: any) => ({ value: g.id, label: g.name })) || [];
  const bloodGroupOptions = bloodGroups?.map((b: any) => ({ value: b.id, label: b.name })) || [];
  const religionOptions = religions?.map((r: any) => ({ value: r.id, label: r.name })) || [];
  const departmentOptions = departments?.map((d: any) => ({ value: d.id, label: d.name })) || [];
  const designationOptions = designations?.map((d: any) => ({ value: d.id, label: d.name })) || [];
  const roleOptions = roles?.map((r: any) => ({ value: r.id, label: r.name })) || [];

  // ============================================
  // Tab Content Components
  // ============================================

  const BasicInfoTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Personal Information"
        description="Enter the staff member's personal details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Staff Number"
          value={formData.staff_no}
          onChange={(e) => handleChange("staff_no", e.target.value)}
          disabled={true}
          loading={staffNoLoading}
        />
        <PrimaryInput
          label="First Name"
          value={formData.first_name}
          onChange={(e) => handleChange("first_name", e.target.value)}
          error={errors.first_name}
          required
          placeholder="Enter first name"
        />
        <PrimaryInput
          label="Last Name"
          value={formData.last_name}
          onChange={(e) => handleChange("last_name", e.target.value)}
          error={errors.last_name}
          required
          placeholder="Enter last name"
        />
        <PrimaryEmailInput
          label="Email"
          value={formData.email}
          onChange={(e) => handleChange("email", e.target.value)}
          error={errors.email}
          required
          placeholder="Enter email address"
        />
        <PrimaryInput
          label="Phone"
          value={formData.phone}
          onChange={(e) => handleChange("phone", e.target.value)}
          placeholder="Enter phone number"
        />
        <PrimaryDateInput
          label="Date of Birth"
          value={formData.date_of_birth}
          onChange={(e) => handleChange("date_of_birth", e.target.value)}
          error={errors.date_of_birth}
          required
        />
        <PrimarySelect
          label="Gender"
          value={formData.gender_id}
          onChange={(e) => handleChange("gender_id", e.target.value)}
          options={genderOptions}
          loading={gendersLoading}
          error={errors.gender_id}
          required
          placeholder="Select gender"
        />
        <PrimarySelect
          label="Blood Group"
          value={formData.blood_group_id}
          onChange={(e) => handleChange("blood_group_id", e.target.value)}
          options={bloodGroupOptions}
          loading={bloodGroupsLoading}
          placeholder="Select blood group"
        />
        <PrimarySelect
          label="Religion"
          value={formData.religion_id}
          onChange={(e) => handleChange("religion_id", e.target.value)}
          options={religionOptions}
          loading={religionsLoading}
          placeholder="Select religion"
        />
        <PrimarySelect
          label="Marital Status"
          value={formData.marital_status}
          onChange={(e) => handleChange("marital_status", e.target.value)}
          options={maritalStatusOptions}
          placeholder="Select marital status"
        />
      </div>
    </div>
  );

  const EmploymentTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Employment Information"
        description="Enter employment details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Joining Date"
          type="date"
          value={formData.joining_date}
          onChange={(e) => handleChange("joining_date", e.target.value)}
          required
        />
        <PrimarySelect
          label="Department"
          value={formData.department_id}
          onChange={(e) => handleChange("department_id", e.target.value)}
          options={departmentOptions}
          loading={departmentsLoading}
          error={errors.department_id}
          required
          placeholder="Select department"
        />
        <PrimarySelect
          label="Designation"
          value={formData.designation_id}
          onChange={(e) => handleChange("designation_id", e.target.value)}
          options={designationOptions}
          loading={designationsLoading}
          error={errors.designation_id}
          required
          placeholder="Select designation"
        />
        <PrimarySelect
          label="Role"
          value={formData.role_id}
          onChange={(e) => handleChange("role_id", e.target.value)}
          options={roleOptions}
          loading={rolesLoading}
          error={errors.role_id}
          required
          placeholder="Select role"
        />
        <PrimaryInput
          label="Qualification"
          value={formData.qualification}
          onChange={(e) => handleChange("qualification", e.target.value)}
          placeholder="e.g., B.Ed, M.Sc, Ph.D"
        />
        <PrimaryInput
          label="Experience"
          value={formData.experience}
          onChange={(e) => handleChange("experience", e.target.value)}
          placeholder="e.g., 5 years"
        />
        <PrimaryInput
          label="Basic Salary"
          type="number"
          value={formData.basic_salary}
          onChange={(e) => handleChange("basic_salary", e.target.value)}
          placeholder="Enter basic salary"
        />
      </div>
    </div>
  );

  const AddressTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Address Information"
        description="Enter current and permanent address"
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PrimaryTextarea
          label="Current Address"
          value={formData.current_address}
          onChange={(e) => handleChange("current_address", e.target.value)}
          placeholder="Enter current address"
          rows={4}
        />
        <PrimaryTextarea
          label="Permanent Address"
          value={formData.permanent_address}
          onChange={(e) => handleChange("permanent_address", e.target.value)}
          placeholder="Enter permanent address"
          rows={4}
        />
      </div>

      <SectionTitle
        title="Emergency Contact"
        description="Enter emergency contact details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Contact Name"
          value={formData.emergency_contact_name}
          onChange={(e) => handleChange("emergency_contact_name", e.target.value)}
          placeholder="Enter emergency contact name"
        />
        <PrimaryInput
          label="Contact Number"
          value={formData.emergency_contact}
          onChange={(e) => handleChange("emergency_contact", e.target.value)}
          placeholder="Enter emergency contact number"
        />
        <PrimaryInput
          label="Relation"
          value={formData.emergency_contact_relation}
          onChange={(e) => handleChange("emergency_contact_relation", e.target.value)}
          placeholder="e.g., Spouse, Parent"
        />
      </div>
    </div>
  );

  const BankInfoTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Bank Account Information"
        description="Enter bank details for salary payment"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Bank Name"
          value={formData.bank_name}
          onChange={(e) => handleChange("bank_name", e.target.value)}
          placeholder="Enter bank name"
        />
        <PrimaryInput
          label="Branch Name"
          value={formData.bank_branch}
          onChange={(e) => handleChange("bank_branch", e.target.value)}
          placeholder="Enter branch name"
        />
        <PrimaryInput
          label="Account Holder Name"
          value={formData.account_name}
          onChange={(e) => handleChange("account_name", e.target.value)}
          placeholder="Enter account holder name"
        />
        <PrimaryInput
          label="Account Number"
          value={formData.account_number}
          onChange={(e) => handleChange("account_number", e.target.value)}
          placeholder="Enter account number"
        />
        <PrimaryInput
          label="IFSC Code / Swift Code"
          value={formData.ifsc_code}
          onChange={(e) => handleChange("ifsc_code", e.target.value)}
          placeholder="Enter IFSC or Swift code"
        />
      </div>
    </div>
  );

  const tabContents = [
    { id: "basic", content: <BasicInfoTab /> },
    { id: "employment", content: <EmploymentTab /> },
    { id: "address", content: <AddressTab /> },
    { id: "bank", content: <BankInfoTab /> },
  ];

  return (
    <div className="space-y-6">
      <WhiteBox padding="none">
        <TabNav
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          variant="default"
        />
        <div className="p-6">
          <TabContent activeTab={activeTab} tabs={tabContents} />
          
          {/* Form Actions */}
          <FormActions
            onCancel={handleCancel}
            onSave={handleSubmit}
            loading={createStaff.isPending}
            saveText="Save Staff"
            saveVariant="success"
          />
        </div>
      </WhiteBox>
    </div>
  );
}
