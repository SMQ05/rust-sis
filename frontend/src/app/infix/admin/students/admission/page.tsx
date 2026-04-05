"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  User,
  Users,
  MapPin,
  GraduationCap,
  Save,
  X,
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
  PrimaryButton,
  FormActions,
  SectionTitle,
} from "@/components/infix";
import {
  useGenders,
  useBloodGroups,
  useReligions,
  useCategories,
  useNextStudentNo,
  useCreateStudent,
} from "@/hooks/useInfixData";

// ============================================
// Tab Configuration
// ============================================

const tabs = [
  { id: "basic", label: "Basic Info", icon: <User size={16} /> },
  { id: "parents", label: "Parents Info", icon: <Users size={16} /> },
  { id: "guardian", label: "Guardian Info", icon: <Users size={16} /> },
  { id: "address", label: "Address", icon: <MapPin size={16} /> },
];

// ============================================
// Form Data Type
// ============================================

interface StudentFormData {
  // Basic Info
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender_id: string;
  blood_group_id: string;
  religion_id: string;
  category_id: string;
  admission_date: string;
  student_no: string;
  
  // Parents Info
  father_name: string;
  father_phone: string;
  father_occupation: string;
  mother_name: string;
  mother_phone: string;
  mother_occupation: string;
  
  // Guardian Info
  guardian_name: string;
  guardian_phone: string;
  guardian_relation: string;
  guardian_occupation: string;
  
  // Address
  current_address: string;
  permanent_address: string;
  emergency_contact: string;
}

const initialFormData: StudentFormData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  date_of_birth: "",
  gender_id: "",
  blood_group_id: "",
  religion_id: "",
  category_id: "",
  admission_date: new Date().toISOString().split("T")[0],
  student_no: "",
  father_name: "",
  father_phone: "",
  father_occupation: "",
  mother_name: "",
  mother_phone: "",
  mother_occupation: "",
  guardian_name: "",
  guardian_phone: "",
  guardian_relation: "",
  guardian_occupation: "",
  current_address: "",
  permanent_address: "",
  emergency_contact: "",
};

// ============================================
// Main Page Component
// ============================================

export default function StudentAdmissionPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("basic");
  const [formData, setFormData] = useState<StudentFormData>(initialFormData);
  const [errors, setErrors] = useState<Partial<Record<keyof StudentFormData, string>>>({});

  // API hooks
  const { data: genders, isLoading: gendersLoading } = useGenders();
  const { data: bloodGroups, isLoading: bloodGroupsLoading } = useBloodGroups();
  const { data: religions, isLoading: religionsLoading } = useReligions();
  const { data: categories, isLoading: categoriesLoading } = useCategories();
  const { data: nextStudentNo, isLoading: studentNoLoading } = useNextStudentNo();
  const createStudent = useCreateStudent();

  // Set student number when loaded
  React.useEffect(() => {
    if (nextStudentNo && !formData.student_no) {
      setFormData((prev) => ({ ...prev, student_no: nextStudentNo }));
    }
  }, [nextStudentNo, formData.student_no]);

  // Handle input change
  const handleChange = (field: keyof StudentFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when field is changed
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof StudentFormData, string>> = {};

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

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    try {
      await createStudent.mutateAsync(formData);
      // Reset form after successful creation
      setFormData(initialFormData);
      setActiveTab("basic");
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  // Handle cancel
  const handleCancel = () => {
    router.push("/infix/admin/students/list");
  };

  // Convert API data to select options
  const genderOptions = genders?.map((g: any) => ({ value: g.id, label: g.name })) || [];
  const bloodGroupOptions = bloodGroups?.map((b: any) => ({ value: b.id, label: b.name })) || [];
  const religionOptions = religions?.map((r: any) => ({ value: r.id, label: r.name })) || [];
  const categoryOptions = categories?.map((c: any) => ({ value: c.id, label: c.name })) || [];

  // ============================================
  // Tab Content Components
  // ============================================

  const BasicInfoTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Basic Information"
        description="Enter the student's basic details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Student Number"
          value={formData.student_no}
          onChange={(e) => handleChange("student_no", e.target.value)}
          disabled={true}
          loading={studentNoLoading}
        />
        <PrimaryInput
          label="Admission Date"
          type="date"
          value={formData.admission_date}
          onChange={(e) => handleChange("admission_date", e.target.value)}
          required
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
          label="Category"
          value={formData.category_id}
          onChange={(e) => handleChange("category_id", e.target.value)}
          options={categoryOptions}
          loading={categoriesLoading}
          placeholder="Select category"
        />
      </div>
    </div>
  );

  const ParentsInfoTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Father's Information"
        description="Enter father's details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Father's Name"
          value={formData.father_name}
          onChange={(e) => handleChange("father_name", e.target.value)}
          placeholder="Enter father's name"
        />
        <PrimaryInput
          label="Father's Phone"
          value={formData.father_phone}
          onChange={(e) => handleChange("father_phone", e.target.value)}
          placeholder="Enter father's phone"
        />
        <PrimaryInput
          label="Father's Occupation"
          value={formData.father_occupation}
          onChange={(e) => handleChange("father_occupation", e.target.value)}
          placeholder="Enter father's occupation"
        />
      </div>

      <SectionTitle
        title="Mother's Information"
        description="Enter mother's details"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Mother's Name"
          value={formData.mother_name}
          onChange={(e) => handleChange("mother_name", e.target.value)}
          placeholder="Enter mother's name"
        />
        <PrimaryInput
          label="Mother's Phone"
          value={formData.mother_phone}
          onChange={(e) => handleChange("mother_phone", e.target.value)}
          placeholder="Enter mother's phone"
        />
        <PrimaryInput
          label="Mother's Occupation"
          value={formData.mother_occupation}
          onChange={(e) => handleChange("mother_occupation", e.target.value)}
          placeholder="Enter mother's occupation"
        />
      </div>
    </div>
  );

  const GuardianInfoTab = () => (
    <div className="space-y-6">
      <SectionTitle
        title="Guardian Information"
        description="Enter guardian details (if different from parents)"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PrimaryInput
          label="Guardian's Name"
          value={formData.guardian_name}
          onChange={(e) => handleChange("guardian_name", e.target.value)}
          placeholder="Enter guardian's name"
        />
        <PrimaryInput
          label="Guardian's Phone"
          value={formData.guardian_phone}
          onChange={(e) => handleChange("guardian_phone", e.target.value)}
          placeholder="Enter guardian's phone"
        />
        <PrimaryInput
          label="Relation"
          value={formData.guardian_relation}
          onChange={(e) => handleChange("guardian_relation", e.target.value)}
          placeholder="e.g., Uncle, Aunt, Grandparent"
        />
        <PrimaryInput
          label="Guardian's Occupation"
          value={formData.guardian_occupation}
          onChange={(e) => handleChange("guardian_occupation", e.target.value)}
          placeholder="Enter guardian's occupation"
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
        <PrimaryInput
          label="Emergency Contact"
          value={formData.emergency_contact}
          onChange={(e) => handleChange("emergency_contact", e.target.value)}
          placeholder="Enter emergency contact number"
        />
      </div>
    </div>
  );

  const tabContents = [
    { id: "basic", content: <BasicInfoTab /> },
    { id: "parents", content: <ParentsInfoTab /> },
    { id: "guardian", content: <GuardianInfoTab /> },
    { id: "address", content: <AddressTab /> },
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
            loading={createStudent.isPending}
            saveText="Save Student"
            saveVariant="success"
          />
        </div>
      </WhiteBox>
    </div>
  );
}
