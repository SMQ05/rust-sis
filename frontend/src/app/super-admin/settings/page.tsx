"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Settings, Shield, Globe, Bell } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-gray-400 mt-1">Platform configuration and security settings.</p>
      </div>

      <div className="grid gap-6 max-w-3xl">
        {/* IP Allow List */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader>
            <CardTitle className="text-base text-gray-200 flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-400" /> IP Allow List
            </CardTitle>
            <CardDescription className="text-gray-500">
              Restrict super admin access to specific IP addresses.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {["203.0.113.0/24", "198.51.100.7"].map((ip) => (
                <div key={ip} className="flex items-center justify-between rounded-lg border border-gray-800 px-3 py-2">
                  <span className="text-sm text-gray-300 font-mono">{ip}</span>
                  <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                    Remove
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Add IP address or CIDR..."
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
              />
              <Button className="bg-blue-600 hover:bg-blue-700 text-white shrink-0">Add</Button>
            </div>
          </CardContent>
        </Card>

        {/* Session Settings */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader>
            <CardTitle className="text-base text-gray-200 flex items-center gap-2">
              <Settings className="h-4 w-4 text-blue-400" /> Session Configuration
            </CardTitle>
            <CardDescription className="text-gray-500">
              Security timeout and session parameters.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-gray-400">JWT Expiry (minutes)</label>
                <Input
                  type="number"
                  defaultValue={15}
                  className="border-gray-700 bg-gray-900 text-gray-100"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-gray-400">Refresh Token TTL (hours)</label>
                <Input
                  type="number"
                  defaultValue={24}
                  className="border-gray-700 bg-gray-900 text-gray-100"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-gray-400">Max Login Attempts</label>
                <Input
                  type="number"
                  defaultValue={5}
                  className="border-gray-700 bg-gray-900 text-gray-100"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-gray-400">Lockout Duration (minutes)</label>
                <Input
                  type="number"
                  defaultValue={5}
                  className="border-gray-700 bg-gray-900 text-gray-100"
                />
              </div>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">Save Changes</Button>
          </CardContent>
        </Card>

        {/* Alert Config */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader>
            <CardTitle className="text-base text-gray-200 flex items-center gap-2">
              <Bell className="h-4 w-4 text-blue-400" /> Alert Notifications
            </CardTitle>
            <CardDescription className="text-gray-500">
              Configure alert channels for system events.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Slack Webhook URL</label>
              <Input
                placeholder="https://hooks.slack.com/services/..."
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Alert Email Recipients</label>
              <Input
                placeholder="ops@sis.com, alerts@sis.com"
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
              />
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">Save Changes</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
