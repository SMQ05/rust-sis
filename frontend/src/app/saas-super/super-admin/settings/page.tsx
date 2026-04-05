/**
 * SaaS Super Admin - Settings Page
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Settings, Shield, Mail, Bell } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-gray-400 mt-1">Configure system-wide settings</p>
      </div>

      {/* Security Settings */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-400" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">Mandatory 2FA</Label>
              <p className="text-sm text-gray-400">Require 2FA for all admin accounts</p>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">IP Whitelisting</Label>
              <p className="text-sm text-gray-400">Restrict access to specific IPs</p>
            </div>
            <Switch />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">Session Timeout</Label>
              <p className="text-sm text-gray-400">Auto-logout after inactivity</p>
            </div>
            <Input
              type="number"
              defaultValue={15}
              className="w-20 bg-[#0d0d14] border-gray-700 text-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-yellow-400" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">Security Alerts</Label>
              <p className="text-sm text-gray-400">Failed logins, suspicious activity</p>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">System Alerts</Label>
              <p className="text-sm text-gray-400">Downtime, errors, warnings</p>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-white">Daily Digest</Label>
              <p className="text-sm text-gray-400">Summary of daily activity</p>
            </div>
            <Switch />
          </div>
        </CardContent>
      </Card>

      {/* Email Settings */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Mail className="w-5 h-5 text-green-400" />
            Email Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label className="text-white">SMTP Host</Label>
            <Input
              defaultValue="smtp.sendgrid.net"
              className="bg-[#0d0d14] border-gray-700 text-white"
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-white">From Email</Label>
            <Input
              defaultValue="noreply@kynexsis.com"
              className="bg-[#0d0d14] border-gray-700 text-white"
            />
          </div>
          <Button className="bg-blue-600 hover:bg-blue-700">Save Settings</Button>
        </CardContent>
      </Card>
    </div>
  );
}
