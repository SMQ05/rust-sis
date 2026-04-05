"use client";

import React, { useState } from "react";
import {
  Menu,
  Bell,
  Search,
  Mail,
  Settings,
  LogOut,
  User,
  ChevronDown,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

interface TopbarProps {
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
}

// ============================================
// Mock Data (Replace with API data)
// ============================================

const mockNotifications: Notification[] = [
  {
    id: "1",
    title: "New Student Admission",
    message: "John Doe has been admitted to Class 10",
    time: "5 minutes ago",
    read: false,
  },
  {
    id: "2",
    title: "Fee Payment Received",
    message: "Fee payment of $500 received from Jane Smith",
    time: "1 hour ago",
    read: false,
  },
  {
    id: "3",
    title: "Exam Schedule Updated",
    message: "Final exam schedule has been updated",
    time: "2 hours ago",
    read: true,
  },
];

// ============================================
// Components
// ============================================

export function Topbar({ onMenuClick, sidebarCollapsed }: TopbarProps) {
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState(mockNotifications);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = () => {
    // Clear auth tokens
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    toast.success("Logged out successfully");
    router.push("/login");
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <header className="infix-topbar">
      {/* Left Side */}
      <div className="infix-topbar-left">
        <button
          className="infx-menu-toggle lg:hidden"
          onClick={onMenuClick}
          aria-label="Toggle menu"
        >
          <Menu size={24} />
        </button>

        {/* Search */}
        <div className="relative hidden md:block">
          {showSearch ? (
            <div className="flex items-center gap-2 bg-[#f5f5f5] rounded-lg px-4 py-2">
              <Search size={18} className="text-[#828bb2]" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none outline-none text-sm text-[#415094] w-48"
                autoFocus
              />
              <button
                onClick={() => {
                  setShowSearch(false);
                  setSearchQuery("");
                }}
                className="text-[#828bb2] hover:text-[#415094]"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              className="infix-topbar-icon"
              onClick={() => setShowSearch(true)}
              aria-label="Search"
            >
              <Search size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Right Side */}
      <div className="infix-topbar-right">
        {/* Messages */}
        <button className="infix-topbar-icon hidden sm:flex" aria-label="Messages">
          <Mail size={20} />
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            className="infix-topbar-icon"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="infix-notification-badge" />
            )}
          </button>

          {/* Notification Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-lg shadow-lg border border-[#e5e5e5] z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e5e5]">
                <span className="font-semibold text-[#415094]">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs text-[#7c32ff] hover:underline"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-[#828bb2]">
                    No notifications
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`px-4 py-3 border-b border-[#e5e5e5] hover:bg-[#f5f5f5] cursor-pointer transition-colors ${
                        !notification.read ? "bg-[#f9f5ff]" : ""
                      }`}
                      onClick={() => markAsRead(notification.id)}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                            !notification.read
                              ? "bg-[#7c32ff]"
                              : "bg-[#e5e5e5]"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#415094] truncate">
                            {notification.title}
                          </p>
                          <p className="text-xs text-[#828bb2] mt-1">
                            {notification.message}
                          </p>
                          <p className="text-xs text-[#a0a0a0] mt-1">
                            {notification.time}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="px-4 py-3 border-t border-[#e5e5e5] text-center">
                <button className="text-sm text-[#7c32ff] hover:underline">
                  View all notifications
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Settings */}
        <button className="infix-topbar-icon hidden sm:flex" aria-label="Settings">
          <Settings size={20} />
        </button>

        {/* User Profile */}
        <div className="relative">
          <div
            className="infix-user-profile"
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}
          >
            <div className="infix-user-avatar">AD</div>
            {!sidebarCollapsed && (
              <>
                <div className="infix-user-info hidden lg:flex">
                  <span className="infix-user-name">Admin User</span>
                  <span className="infix-user-role">Super Admin</span>
                </div>
                <ChevronDown
                  size={16}
                  className="text-[#828bb2] hidden lg:block"
                />
              </>
            )}
          </div>

          {/* Profile Dropdown */}
          {showProfile && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border border-[#e5e5e5] z-50">
              <div className="px-4 py-3 border-b border-[#e5e5e5]">
                <p className="font-semibold text-[#415094]">Admin User</p>
                <p className="text-xs text-[#828bb2]">admin@kynex.edu</p>
              </div>
              <button
                className="w-full px-4 py-3 text-left text-sm text-[#415094] hover:bg-[#f5f5f5] flex items-center gap-2"
                onClick={() => {
                  setShowProfile(false);
                  router.push("/infix/admin/profile");
                }}
              >
                <User size={16} />
                My Profile
              </button>
              <button
                className="w-full px-4 py-3 text-left text-sm text-[#415094] hover:bg-[#f5f5f5] flex items-center gap-2"
                onClick={() => {
                  setShowProfile(false);
                  router.push("/infix/admin/settings");
                }}
              >
                <Settings size={16} />
                Settings
              </button>
              <div className="border-t border-[#e5e5e5]">
                <button
                  className="w-full px-4 py-3 text-left text-sm text-[#f44336] hover:bg-[#fff5f5] flex items-center gap-2"
                  onClick={handleLogout}
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Click outside to close dropdowns */}
      {(showNotifications || showProfile) && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => {
            setShowNotifications(false);
            setShowProfile(false);
          }}
        />
      )}
    </header>
  );
}
