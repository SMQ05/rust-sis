"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  UtensilsCrossed,
  ShoppingCart,
  DollarSign,
  Users,
  Clock,
  Salad,
} from "lucide-react";

const mockMenu = [
  { id: "1", name: "Chicken Biryani", category: "Main", price: 200, available: true, calories: 650, allergens: "None" },
  { id: "2", name: "Vegetable Karahi", category: "Main", price: 150, available: true, calories: 380, allergens: "None" },
  { id: "3", name: "Fruit Salad", category: "Snack", price: 80, available: true, calories: 120, allergens: "None" },
  { id: "4", name: "Chicken Sandwich", category: "Snack", price: 120, available: false, calories: 420, allergens: "Gluten" },
  { id: "5", name: "Mango Lassi", category: "Beverage", price: 60, available: true, calories: 180, allergens: "Dairy" },
  { id: "6", name: "Mineral Water", category: "Beverage", price: 30, available: true, calories: 0, allergens: "None" },
];

const mockOrders = [
  { id: "1", orderNum: "ORD-001", student: "Ali Ahmed", total: 350, items: 3, method: "Card", time: "11:30 AM" },
  { id: "2", orderNum: "ORD-002", student: "Sara Khan", total: 230, items: 2, method: "Cash", time: "11:35 AM" },
  { id: "3", orderNum: "ORD-003", student: "Hassan Raza", total: 150, items: 1, method: "Meal Plan", time: "11:40 AM" },
  { id: "4", orderNum: "ORD-004", student: "Zainab Malik", total: 410, items: 4, method: "Card", time: "11:45 AM" },
];

const mockMealPlans = [
  { id: "1", name: "Standard Plan", price: 4000, meals: 1, subscribers: 120 },
  { id: "2", name: "Premium Plan", price: 7000, meals: 2, subscribers: 45 },
  { id: "3", name: "Staff Plan", price: 5000, meals: 1, subscribers: 30 },
];

export default function CafeteriaDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cafeteria Dashboard</h1>
        <p className="text-muted-foreground">Menu management, orders, meal plans, and kitchen operations.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Today&apos;s Orders" value={156} icon={ShoppingCart} description="Peak hour: 11-12 AM" />
        <StatCard title="Today&apos;s Revenue" value="PKR 28.5K" icon={DollarSign} trend={{ value: 8, label: "from yesterday" }} />
        <StatCard title="Active Menu Items" value={18} icon={UtensilsCrossed} description="2 unavailable" />
        <StatCard title="Meal Plan Subscribers" value={195} icon={Users} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Menu */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Salad size={18} />
              Today&apos;s Menu
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockMenu.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{m.category} • {m.calories} cal{m.allergens !== "None" ? ` • ⚠️ ${m.allergens}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">PKR {m.price}</span>
                    <Badge variant={m.available ? "success" : "destructive"}>{m.available ? "Available" : "Sold Out"}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock size={18} />
              Recent Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockOrders.map((o) => (
                <div key={o.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{o.orderNum} — {o.student}</p>
                    <p className="text-xs text-muted-foreground">{o.items} items • {o.method} • {o.time}</p>
                  </div>
                  <span className="text-sm font-bold">PKR {o.total}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Meal Plans */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Meal Plans</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockMealPlans.map((p) => (
              <div key={p.id} className="p-4 rounded-lg border">
                <h4 className="font-medium">{p.name}</h4>
                <p className="text-2xl font-bold mt-1">PKR {p.price.toLocaleString()}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
                <p className="text-xs text-muted-foreground mt-1">{p.meals} meal(s)/day • {p.subscribers} subscribers</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
