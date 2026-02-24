import { useQuery } from '@tanstack/react-query';

export interface ClinicHeroStats {
    urgentAlerts: number;
    clinicVisitsToday: number;
    medsDueSoon: number;
    immunizationCompliancePercent: number;
}

export interface UrgentAlert {
    id: string;
    studentName: string;
    condition: string;
    severity: 'Critical' | 'High' | 'Medium';
    time: string;
}

export interface ClinicLogEntry {
    id: string;
    time: string;
    studentName: string;
    reason: string;
    actionTaken: string;
    status: 'Resolved' | 'Sent Home' | 'Monitoring';
}

export interface MedicationTask {
    id: string;
    studentName: string;
    medication: string;
    dosage: string;
    scheduledTime: string;
    status: 'Pending' | 'Dispensed' | 'Missed';
}

export interface IncidentHeatmapData {
    location: string;
    count: number;
}

export interface ImmunizationStatus {
    category: 'Up to Date' | 'Expiring < 30 Days' | 'Overdue' | 'Exempt';
    count: number;
}

export interface ChronicCondition {
    condition: string;
    count: number;
}

export interface InventoryItem {
    id: string;
    itemName: string;
    stock: number;
    threshold: number;
    status: 'Low' | 'Critical' | 'Adequate';
}

export interface ClinicDashboardData {
    hero: ClinicHeroStats;
    urgentAlerts: UrgentAlert[];
    dailyLog: ClinicLogEntry[];
    medications: MedicationTask[];
    incidents: IncidentHeatmapData[];
    immunizations: ImmunizationStatus[];
    chronicConditions: ChronicCondition[];
    inventory: InventoryItem[];
    aiInsights: string[];
    // Optionals
    mentalHealthReferrals: number;
    activeOutbreaks: string[];
}

const MOCK_CLINIC_DASHBOARD: ClinicDashboardData = {
    hero: {
        urgentAlerts: 3,
        clinicVisitsToday: 24,
        medsDueSoon: 5,
        immunizationCompliancePercent: 94.5,
    },
    urgentAlerts: [
        { id: "U1", studentName: "Michael Chang", condition: "Severe Asthma Actively Wheezing", severity: "Critical", time: "Just now" },
        { id: "U2", studentName: "Emma Stone", condition: "Anaphylaxis Risk - Peanuts Exposure", severity: "High", time: "10 mins ago" },
        { id: "U3", studentName: "James Dean", condition: "Blood Sugar Low (65 mg/dL)", severity: "Medium", time: "30 mins ago" },
    ],
    dailyLog: [
        { id: "L1", time: "08:15 AM", studentName: "Sarah Connor", reason: "Headache", actionTaken: "Rest, Ibuprofen given", status: "Resolved" },
        { id: "L2", time: "09:30 AM", studentName: "John Smith", reason: "Fever (101.2°F)", actionTaken: "Parent contacted", status: "Sent Home" },
        { id: "L3", time: "10:05 AM", studentName: "Robert Fox", reason: "Scraped knee", actionTaken: "Cleaned and bandaged", status: "Resolved" },
        { id: "L4", time: "10:45 AM", studentName: "Jane Doe", reason: "Stomach ache", actionTaken: "Resting in clinic", status: "Monitoring" },
    ],
    medications: [
        { id: "M1", studentName: "Alex Rivera", medication: "Adderall", dosage: "10mg", scheduledTime: "11:30 AM", status: "Pending" },
        { id: "M2", studentName: "Chloe Kim", medication: "Albuterol Inhaler", dosage: "2 Puffs", scheduledTime: "12:00 PM", status: "Pending" },
        { id: "M3", studentName: "David Chen", medication: "Insulin", dosage: "5 Units", scheduledTime: "12:30 PM", status: "Pending" },
        { id: "M4", studentName: "Sophie Martin", medication: "Ritalin", dosage: "20mg", scheduledTime: "08:00 AM", status: "Dispensed" },
    ],
    incidents: [
        { location: "Playground", count: 42 },
        { location: "Gymnasium", count: 28 },
        { location: "Hallways", count: 15 },
        { location: "Cafeteria", count: 10 },
        { location: "Classrooms", count: 8 },
    ],
    immunizations: [
        { category: "Up to Date", count: 1850 },
        { category: "Expiring < 30 Days", count: 85 },
        { category: "Overdue", count: 42 },
        { category: "Exempt", count: 23 },
    ],
    chronicConditions: [
        { condition: "Asthma", count: 145 },
        { condition: "Food Allergies", count: 82 },
        { condition: "ADHD", count: 210 },
        { condition: "Type 1 Diabetes", count: 15 },
        { condition: "Epilepsy", count: 8 },
    ],
    inventory: [
        { id: "I1", itemName: "EpiPen Auto-Injector", stock: 2, threshold: 5, status: "Critical" },
        { id: "I2", itemName: "Ibuprofen 200mg", stock: 150, threshold: 200, status: "Low" },
        { id: "I3", itemName: "Ice Packs", stock: 8, threshold: 20, status: "Low" },
        { id: "I4", itemName: "Bandage Assortment", stock: 450, threshold: 100, status: "Adequate" },
    ],
    aiInsights: [
        "Spike in gastrointestinal complaints (8 visits) today. Potentially linked to a viral outbreak. 🦠",
        "42 students have immunizations expiring in the next 30 days. Recommend sending automated portal reminders. 📅",
        "EpiPen inventory is critically low (2 remaining). Restock immediately. 🚨"
    ],
    mentalHealthReferrals: 14,
    activeOutbreaks: ["Norovirus (Mild)", "Strep Throat (Monitor)"]
};

export function useClinicDashboardOverview() {
    return useQuery<ClinicDashboardData, Error>({
        queryKey: ['clinic-dashboard-overview'],
        queryFn: async () => {
            return new Promise<ClinicDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_CLINIC_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
