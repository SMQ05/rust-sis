import { useQuery } from '@tanstack/react-query';

export interface TransportHeroStats {
    activeFleetCount: number;
    currentDelaysMins: number;
    pickupCoveragePercent: number;
    safetyScore: number;
}

export interface BusLocation {
    id: string;
    busNumber: string;
    lat: number;
    lng: number;
    status: 'On Time' | 'Delayed' | 'Incident';
    speed: number;
    driverName: string;
}

export interface BusStatusCard {
    id: string;
    busNumber: string;
    route: string;
    eta: string;
    occupancy: number; // percent
    status: 'On Time' | 'Delayed' | 'Maintenance';
}

export interface DelayIncident {
    id: string;
    time: string;
    busNumber: string;
    issue: string;
    severity: 'High' | 'Medium' | 'Low';
}

export interface DailyManifest {
    id: string;
    route: string;
    assignedBus: string;
    boardingCount: number;
    totalCapacity: number;
    status: 'In Progress' | 'Completed' | 'Pending';
}

export interface DriverAssignment {
    id: string;
    driverName: string;
    assignedRoute: string;
    shiftStatus: 'Active' | 'On Break' | 'Off Duty';
}

export interface MaintenanceFault {
    id: string;
    busNumber: string;
    faultDescription: string;
    reportedBy: string;
    severity: 'Critical' | 'Warning' | 'Routine';
}

export interface TransportDashboardData {
    hero: TransportHeroStats;
    liveFleet: BusLocation[];
    busStatuses: BusStatusCard[];
    incidents: DelayIncident[];
    manifests: DailyManifest[];
    drivers: DriverAssignment[];
    maintenanceAlerts: MaintenanceFault[];
    aiInsights: string[];
    // Optionals
    parentAlertQueue: number;
    routeOptimizationSavings: number; // percentage
    fuelEfficiencyStr: string;
}

const MOCK_TRANSPORT_DASHBOARD: TransportDashboardData = {
    hero: {
        activeFleetCount: 42,
        currentDelaysMins: 15,
        pickupCoveragePercent: 98.5,
        safetyScore: 99.2,
    },
    liveFleet: [
        { id: "B1", busNumber: "101", lat: 34.0522, lng: -118.2437, status: "On Time", speed: 35, driverName: "John Smith" },
        { id: "B2", busNumber: "104", lat: 34.0582, lng: -118.2510, status: "Delayed", speed: 12, driverName: "Sarah Connor" },
        { id: "B3", busNumber: "112", lat: 34.0450, lng: -118.2395, status: "Incident", speed: 0, driverName: "Robert Fox" },
    ],
    busStatuses: [
        { id: "S1", busNumber: "101", route: "Morning North-A", eta: "07:15 AM", occupancy: 85, status: "On Time" },
        { id: "S2", busNumber: "104", route: "Morning East-B", eta: "07:35 AM", occupancy: 92, status: "Delayed" },
        { id: "S3", busNumber: "108", route: "Morning West-C", eta: "07:20 AM", occupancy: 65, status: "On Time" },
    ],
    incidents: [
        { id: "I1", time: "06:45 AM", busNumber: "104", issue: "Heavy traffic on I-5", severity: "Low" },
        { id: "I2", time: "07:05 AM", busNumber: "112", issue: "Flat tire, awaiting tow", severity: "High" },
    ],
    manifests: [
        { id: "M1", route: "North-A", assignedBus: "101", boardingCount: 45, totalCapacity: 50, status: "In Progress" },
        { id: "M2", route: "East-B", assignedBus: "104", boardingCount: 52, totalCapacity: 55, status: "In Progress" },
        { id: "M3", route: "South-C", assignedBus: "105", boardingCount: 30, totalCapacity: 50, status: "Pending" },
        { id: "M4", route: "West-D", assignedBus: "106", boardingCount: 48, totalCapacity: 50, status: "Completed" },
    ],
    drivers: [
        { id: "D1", driverName: "John Smith", assignedRoute: "North-A", shiftStatus: "Active" },
        { id: "D2", driverName: "Sarah Connor", assignedRoute: "East-B", shiftStatus: "Active" },
        { id: "D3", driverName: "Michael Chang", assignedRoute: "Unassigned", shiftStatus: "On Break" },
        { id: "D4", driverName: "Emma Stone", assignedRoute: "South-C", shiftStatus: "Active" },
    ],
    maintenanceAlerts: [
        { id: "F1", busNumber: "112", faultDescription: "Tire Pressure Critical", reportedBy: "Telematics", severity: "Critical" },
        { id: "F2", busNumber: "108", faultDescription: "Check Engine Light", reportedBy: "Driver", severity: "Warning" },
        { id: "F3", busNumber: "120", faultDescription: "Scheduled Oil Change", reportedBy: "System", severity: "Routine" },
    ],
    aiInsights: [
        "Re-routing Bus 104 via Washington Blvd could save 12 mins. 🗺️",
        "Bus 112 tire pressure patterns indicate likely puncture. Replacement advised. 🔧",
        "Morning North-A route consistently operates at 90%+ capacity. Consider deploying larger bus. 🚌"
    ],
    parentAlertQueue: 14,
    routeOptimizationSavings: 8.5,
    fuelEfficiencyStr: "6.2 MPG (Avg)"
};

export function useTransportDashboardOverview() {
    return useQuery<TransportDashboardData, Error>({
        queryKey: ['transport-dashboard-overview'],
        queryFn: async () => {
            return new Promise<TransportDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_TRANSPORT_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
