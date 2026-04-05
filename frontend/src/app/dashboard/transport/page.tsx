"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Bus,
  Users,
  Clock,
  Wrench,
  Navigation,
} from "lucide-react";

const mockRoutes = [
  { id: "1", name: "Route A - North", driver: "Rashid Ali", vehicle: "BUS-001", capacity: 40, riders: 35, status: "en-route", eta: "7:45 AM" },
  { id: "2", name: "Route B - South", driver: "Khalid Khan", vehicle: "BUS-002", capacity: 40, riders: 38, status: "en-route", eta: "7:50 AM" },
  { id: "3", name: "Route C - East", driver: "Hamza Shah", vehicle: "VAN-001", capacity: 15, riders: 12, status: "arrived", eta: "Arrived" },
  { id: "4", name: "Route D - West", driver: "Imran Malik", vehicle: "BUS-003", capacity: 40, riders: 32, status: "departed", eta: "7:30 AM" },
  { id: "5", name: "Route E - Central", driver: "Tariq Ahmed", vehicle: "VAN-002", capacity: 15, riders: 14, status: "delayed", eta: "8:05 AM" },
];

const mockMaintenance = [
  { id: "1", vehicle: "BUS-001", type: "Oil Change", date: "Mar 1", status: "scheduled", cost: 5000 },
  { id: "2", vehicle: "BUS-003", type: "Brake Inspection", date: "Feb 28", status: "overdue", cost: 8000 },
  { id: "3", vehicle: "VAN-001", type: "Tire Rotation", date: "Mar 5", status: "scheduled", cost: 3000 },
];

const statusColors: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  "en-route": "secondary",
  arrived: "success",
  departed: "success",
  delayed: "destructive",
};

export default function TransportDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transport Dashboard</h1>
        <p className="text-muted-foreground">Fleet management, route tracking, and vehicle maintenance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Routes" value={5} icon={Bus} description="3 buses, 2 vans" />
        <StatCard title="Total Riders" value={131} icon={Users} description="Across all routes" />
        <StatCard title="On-Time Rate" value="94.5%" icon={Clock} trend={{ value: 1.2, label: "from last week" }} />
        <StatCard title="Maintenance Due" value={2} icon={Wrench} description="1 overdue" />
      </div>

      {/* Live Route Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Navigation size={18} />
            Live Route Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {mockRoutes.map((r) => (
              <div key={r.id} className="flex items-center justify-between p-4 rounded-lg border">
                <div className="flex items-center gap-4">
                  <Bus size={24} className="text-blue-600" />
                  <div>
                    <p className="text-sm font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">Driver: {r.driver} • {r.vehicle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-medium">{r.riders}/{r.capacity} riders</p>
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden mt-1">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(r.riders / r.capacity) * 100}%` }} />
                    </div>
                  </div>
                  <div className="text-right w-24">
                    <Badge variant={statusColors[r.status]}>{r.status}</Badge>
                    <p className="text-xs text-muted-foreground mt-1">ETA: {r.eta}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Vehicle Maintenance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench size={18} />
            Upcoming Maintenance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockMaintenance.map((m) => (
              <div key={m.id} className="p-4 rounded-lg border">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-sm">{m.vehicle}</h4>
                  <Badge variant={m.status === "overdue" ? "destructive" : "secondary"}>{m.status}</Badge>
                </div>
                <p className="text-sm">{m.type}</p>
                <p className="text-xs text-muted-foreground mt-1">Scheduled: {m.date} • Est. PKR {m.cost.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
