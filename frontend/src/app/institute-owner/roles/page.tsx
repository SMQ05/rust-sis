"use client";

import { useEffect, useState } from "react";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  ShieldOff,
  Search,
  UserPlus,
  Ban,
  ArrowUpDown,
  Loader2,
  AlertCircle,
  CheckCircle,
  Crown,
  Lock,
  MoreHorizontal,
  Users,
  Settings2,
  Plus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, endpoints } from "@/lib/api/client";
import { instituteOwnerApi } from "@/lib/api";

interface Role {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_protected: boolean;
  is_system: boolean;
  authority_level: number;
  assigned_count: number;
  status: "active" | "suspended";
  created_at: string;
  permissions?: string[];
  can_override?: string[];
}

interface StaffMember {
  id: string;
  name: string;
  email: string;
  department?: string;
  current_roles: string[];
}

const PROTECTED_ROLES = ["Admin", "Financial Admin", "Exam Admin", "Bursar"];

// Default authority levels based on role hierarchy
const ROLE_AUTHORITY_MAP: Record<string, number> = {
  super_admin: 10,
  multi_campus_head: 9,
  institute_owner: 9,
  admin: 8,
  financial_admin: 8,
  exam_admin: 7,
  sub_admin: 6,
  bursar: 6,
  hr_manager: 6,
  registrar: 5,
  teacher: 4,
  counselor: 4,
  nurse: 4,
  librarian: 3,
  transport_manager: 3,
  cafeteria_manager: 3,
  attendance_clerk: 3,
  student: 1,
  parent: 1,
};

// Default descriptions for system roles
const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: "Full system access with all privileges",
  multi_campus_head: "Oversees multiple campuses and their operations",
  institute_owner: "Owner-level access to the institute",
  admin: "School-level administrator with broad permissions",
  financial_admin: "Manages all financial operations and approvals",
  exam_admin: "Manages exam scheduling, grading, and results",
  sub_admin: "Delegated admin with limited scope",
  bursar: "Handles fee collection, payments, and financial records",
  hr_manager: "Manages staff records, payroll, and HR processes",
  registrar: "Manages student enrollment and academic records",
  teacher: "Teaches classes, manages grades and attendance",
  counselor: "Student counseling and behavioral support",
  nurse: "Health records and medical support",
  librarian: "Library management and book circulation",
  transport_manager: "Manages school transport and routes",
  cafeteria_manager: "Manages cafeteria operations and menu",
  attendance_clerk: "Records and manages daily attendance",
  student: "Student access to portal and resources",
  parent: "Parent access to child information and communication",
};

function getDefaultAuthorityLevel(roleName: string): number {
  return ROLE_AUTHORITY_MAP[roleName] ?? 2;
}

function getDefaultDescription(roleName: string): string {
  return ROLE_DESCRIPTIONS[roleName] ?? "";
}

export default function InstituteOwnerRolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [actionLoading, setActionLoading] = useState(false);

  // Dialog states
  const [overrideDialog, setOverrideDialog] = useState(false);
  const [suspendDialog, setSuspendDialog] = useState(false);
  const [authorityDialog, setAuthorityDialog] = useState(false);
  const [createRoleDialog, setCreateRoleDialog] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);

  // Override assignment form
  const [overrideUserId, setOverrideUserId] = useState("");
  const [overrideRoleId, setOverrideRoleId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  // Suspend form
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendDuration, setSuspendDuration] = useState<number | undefined>(undefined);

  // Authority level form
  const [authorityLevel, setAuthorityLevel] = useState(5);
  const [canOverride, setCanOverride] = useState<string[]>([]);

  // Create role form
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);

  useEffect(() => {
    fetchRoles();
    fetchStaff();
  }, []);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      setError(null);
      // Backend returns { system_roles: [...], custom_roles: [...], protected_roles: [...] }
      const data = await api.get<{
        system_roles?: { role: string; type: string; display_name: string; is_protected: boolean }[];
        custom_roles?: { role: string; type: string; id: string; description?: string; permissions?: string[]; is_protected: boolean; is_active: boolean }[];
        protected_roles?: string[];
      }>(endpoints.instituteOwner.roles.list);

      // Filter out SaaS/platform-level roles that institute owners shouldn't manage
      const HIDDEN_ROLES = ["super_admin", "multi_campus_head", "institute_owner"];
      const filteredSystemRoles = (data.system_roles || []).filter(
        (r) => !HIDDEN_ROLES.includes(r.role)
      );

      // Merge system_roles and custom_roles into a flat Role[] array
      const systemRoles: Role[] = filteredSystemRoles.map((r, i) => ({
        id: `system-${r.role}-${i}`,
        name: r.role,
        display_name: r.display_name || r.role.replace(/_/g, " "),
        description: getDefaultDescription(r.role),
        is_protected: r.is_protected,
        is_system: true,
        authority_level: getDefaultAuthorityLevel(r.role),
        assigned_count: 0,
        status: "active" as const,
        created_at: new Date().toISOString(),
        permissions: [],
      }));

      const customRoles: Role[] = (data.custom_roles || []).map((r) => ({
        id: r.id || `custom-${r.role}`,
        name: r.role,
        display_name: r.role.replace(/_/g, " "),
        description: r.description || "",
        is_protected: r.is_protected,
        is_system: false,
        authority_level: getDefaultAuthorityLevel(r.role),
        assigned_count: 0,
        status: (r.is_active ? "active" : "suspended") as "active" | "suspended",
        created_at: new Date().toISOString(),
        permissions: r.permissions || [],
      }));

      setRoles([...systemRoles, ...customRoles]);
    } catch (err) {
      console.error("Failed to fetch roles:", err);
      setError("Failed to load roles. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      const data = await api.get<{ items?: StaffMember[] }>(endpoints.instituteOwner.staff.list);
      setStaffMembers(data.items || []);
    } catch {
      console.error("Failed to fetch staff members");
    }
  };

  const handleOverrideAssignment = async () => {
    if (!overrideUserId || !overrideRoleId || !overrideReason) return;
    try {
      setActionLoading(true);
      await instituteOwnerApi.overrideRoleAssignment({
        userId: overrideUserId,
        roleId: overrideRoleId,
        reason: overrideReason,
      });
      setSuccess("Role assignment override applied successfully");
      setOverrideDialog(false);
      setOverrideUserId("");
      setOverrideRoleId("");
      setOverrideReason("");
      fetchRoles();
    } catch (err) {
      console.error("Override failed:", err);
      setError("Failed to override role assignment. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspendRole = async () => {
    if (!selectedRole || !suspendReason) return;
    try {
      setActionLoading(true);
      await instituteOwnerApi.suspendRole({
        roleId: selectedRole.id,
        reason: suspendReason,
        duration: suspendDuration,
      });
      setSuccess(`Role "${selectedRole.display_name}" has been suspended`);
      setSuspendDialog(false);
      setSelectedRole(null);
      setSuspendReason("");
      setSuspendDuration(undefined);
      fetchRoles();
    } catch (err) {
      console.error("Suspend failed:", err);
      setError("Failed to suspend role. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSetAuthorityLevel = async () => {
    if (!selectedRole) return;
    try {
      setActionLoading(true);
      await instituteOwnerApi.setAuthorityLevel(selectedRole.id, authorityLevel, canOverride);
      setSuccess(`Authority level for "${selectedRole.display_name}" updated to ${authorityLevel}`);
      setAuthorityDialog(false);
      setSelectedRole(null);
      fetchRoles();
    } catch (err) {
      console.error("Authority level update failed:", err);
      setError("Failed to update authority level. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim()) return;
    try {
      setActionLoading(true);
      await api.post(endpoints.admin.roles.custom, {
        name: newRoleName.trim().toLowerCase().replace(/\s+/g, "_"),
        description: newRoleDescription.trim() || null,
        permissions: newRolePermissions.length > 0 ? newRolePermissions : [],
      });
      setSuccess(`Custom role "${newRoleName}" created successfully`);
      setCreateRoleDialog(false);
      setNewRoleName("");
      setNewRoleDescription("");
      setNewRolePermissions([]);
      fetchRoles();
    } catch (err) {
      console.error("Create role failed:", err);
      setError("Failed to create custom role. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const getRoleBadge = (role: Role) => {
    if (role.status === "suspended") {
      return <Badge className="bg-red-100 text-red-700 hover:bg-red-100"><ShieldOff className="w-3 h-3 mr-1" />Suspended</Badge>;
    }
    if (role.is_protected) {
      return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100"><Lock className="w-3 h-3 mr-1" />Protected</Badge>;
    }
    if (role.is_system) {
      return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100"><ShieldCheck className="w-3 h-3 mr-1" />System</Badge>;
    }
    return <Badge variant="outline" className="text-slate-600"><Shield className="w-3 h-3 mr-1" />Custom</Badge>;
  };

  const getAuthorityBadge = (level: number) => {
    if (level >= 8) return <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100">Level {level} - Critical</Badge>;
    if (level >= 6) return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Level {level} - High</Badge>;
    if (level >= 4) return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Level {level} - Medium</Badge>;
    return <Badge variant="outline" className="text-slate-500">Level {level} - Low</Badge>;
  };

  const filteredRoles = roles.filter((role) => {
    const matchesSearch =
      role.display_name.toLowerCase().includes(search.toLowerCase()) ||
      role.description.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filterType === "all" ||
      (filterType === "protected" && role.is_protected) ||
      (filterType === "system" && role.is_system && !role.is_protected) ||
      (filterType === "custom" && !role.is_system && !role.is_protected) ||
      (filterType === "suspended" && role.status === "suspended");
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: roles.length,
    protected: roles.filter((r) => r.is_protected).length,
    active: roles.filter((r) => r.status === "active").length,
    suspended: roles.filter((r) => r.status === "suspended").length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Role Management</h1>
          <p className="text-slate-500">Manage roles, permissions, and authority levels</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setCreateRoleDialog(true)}
            variant="outline"
            className="flex items-center gap-2 border-amber-300 text-amber-700 hover:bg-amber-50"
          >
            <Plus className="w-4 h-4" />
            Create Role
          </Button>
          <Button
            onClick={() => setOverrideDialog(true)}
            className="bg-amber-600 hover:bg-amber-700 flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Override Assignment
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <AlertDescription className="text-green-700">{success}</AlertDescription>
        </Alert>
      )}

      {/* Protected Roles Notice */}
      <Alert className="bg-amber-50 border-amber-200">
        <Crown className="w-4 h-4 text-amber-600" />
        <AlertTitle className="text-amber-800">Institute Owner Authority</AlertTitle>
        <AlertDescription className="text-amber-700">
          As Institute Owner, you can directly assign protected roles (Admin, Financial Admin, Exam Admin, Bursar),
          override any role assignment made by Admin, suspend roles, and manage authority levels.
        </AlertDescription>
      </Alert>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-700">Total Roles</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-700">Protected Roles</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{stats.protected}</div>
            <p className="text-xs text-amber-600 mt-1">Require owner approval</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-700">Active Roles</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.active}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-rose-50 border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-700">Suspended Roles</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">{stats.suspended}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="roles" className="w-full">
        <TabsList className="bg-amber-100/60 border border-amber-200/60">
          <TabsTrigger
            value="roles"
            className="data-[state=active]:bg-amber-600 data-[state=active]:text-white"
          >
            <Shield className="w-4 h-4 mr-2" />
            All Roles
          </TabsTrigger>
          <TabsTrigger
            value="protected"
            className="data-[state=active]:bg-amber-600 data-[state=active]:text-white"
          >
            <Lock className="w-4 h-4 mr-2" />
            Protected Roles
          </TabsTrigger>
          <TabsTrigger
            value="authority"
            className="data-[state=active]:bg-amber-600 data-[state=active]:text-white"
          >
            <ArrowUpDown className="w-4 h-4 mr-2" />
            Authority Hierarchy
          </TabsTrigger>
        </TabsList>

        {/* All Roles Tab */}
        <TabsContent value="roles" className="space-y-4 mt-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder="Search roles..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Filter by type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="protected">Protected</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Roles Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Roles ({filteredRoles.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Authority Level</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRoles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                        No roles found matching your criteria
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRoles.map((role) => (
                      <TableRow key={role.id} className={role.status === "suspended" ? "opacity-60" : ""}>
                        <TableCell>
                          <div>
                            <div className="font-medium text-slate-900">{role.display_name}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{role.description}</div>
                          </div>
                        </TableCell>
                        <TableCell>{getRoleBadge(role)}</TableCell>
                        <TableCell>{getAuthorityBadge(role.authority_level)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-slate-400" />
                            <span className="font-medium">{role.assigned_count}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {role.status === "active" ? (
                            <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Active</Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Suspended</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedRole(role);
                                  setAuthorityLevel(role.authority_level);
                                  setCanOverride(role.can_override || []);
                                  setAuthorityDialog(true);
                                }}
                              >
                                <ArrowUpDown className="w-4 h-4 mr-2" />
                                Set Authority Level
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setOverrideRoleId(role.id);
                                  setOverrideDialog(true);
                                }}
                              >
                                <UserPlus className="w-4 h-4 mr-2" />
                                Override Assignment
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {role.status === "active" ? (
                                <DropdownMenuItem
                                  className="text-red-600 focus:text-red-600"
                                  onClick={() => {
                                    setSelectedRole(role);
                                    setSuspendDialog(true);
                                  }}
                                >
                                  <Ban className="w-4 h-4 mr-2" />
                                  Suspend Role
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  className="text-green-600 focus:text-green-600"
                                  onClick={() => {
                                    setSelectedRole(role);
                                    setSuspendReason("Reinstating role");
                                    setSuspendDialog(true);
                                  }}
                                >
                                  <CheckCircle className="w-4 h-4 mr-2" />
                                  Reinstate Role
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Protected Roles Tab */}
        <TabsContent value="protected" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roles
              .filter((r) => r.is_protected)
              .map((role) => (
                <Card key={role.id} className="border-amber-200/60">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                          <Lock className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                          <CardTitle className="text-base">{role.display_name}</CardTitle>
                          <CardDescription>{role.description}</CardDescription>
                        </div>
                      </div>
                      {getRoleBadge(role)}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Assigned Staff</p>
                        <p className="text-lg font-bold text-slate-900">{role.assigned_count}</p>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Authority Level</p>
                        <p className="text-lg font-bold text-slate-900">{role.authority_level}/10</p>
                      </div>
                    </div>

                    {role.permissions && role.permissions.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-500 mb-2">Key Permissions</p>
                        <div className="flex flex-wrap gap-1.5">
                          {role.permissions.map((perm) => (
                            <Badge key={perm} variant="outline" className="text-xs capitalize">
                              {perm.replace(/_/g, " ")}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setOverrideRoleId(role.id);
                          setOverrideDialog(true);
                        }}
                      >
                        <UserPlus className="w-4 h-4 mr-1" />
                        Assign
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setSelectedRole(role);
                          setAuthorityLevel(role.authority_level);
                          setCanOverride(role.can_override || []);
                          setAuthorityDialog(true);
                        }}
                      >
                        <Settings2 className="w-4 h-4 mr-1" />
                        Authority
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>

          {roles.filter((r) => r.is_protected).length === 0 && (
            <div className="text-center py-8 text-slate-500">
              <Lock className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="font-medium">No protected roles found</p>
            </div>
          )}
        </TabsContent>

        {/* Authority Hierarchy Tab */}
        <TabsContent value="authority" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowUpDown className="w-5 h-5" />
                Role Authority Hierarchy
              </CardTitle>
              <CardDescription>
                Higher authority levels can override lower ones. As Institute Owner (Level 10), you can modify any role&apos;s authority level.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {/* Owner level indicator */}
                <div className="flex items-center gap-4 p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <div className="w-12 h-8 rounded bg-amber-500 text-white flex items-center justify-center text-sm font-bold">
                    10
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-amber-900">Institute Owner</span>
                      <Badge className="bg-amber-200 text-amber-800 hover:bg-amber-200">You</Badge>
                    </div>
                    <p className="text-xs text-amber-700">Maximum authority - can override all roles</p>
                  </div>
                </div>

                {/* Sorted roles by authority level */}
                {[...roles]
                  .sort((a, b) => b.authority_level - a.authority_level)
                  .map((role) => (
                    <div
                      key={role.id}
                      className={`flex items-center gap-4 p-3 rounded-lg border ${
                        role.status === "suspended"
                          ? "bg-red-50/50 border-red-200/60 opacity-60"
                          : "bg-white border-slate-200 hover:border-amber-200"
                      } transition-colors`}
                    >
                      <div
                        className={`w-12 h-8 rounded flex items-center justify-center text-sm font-bold text-white ${
                          role.authority_level >= 8
                            ? "bg-purple-500"
                            : role.authority_level >= 6
                            ? "bg-amber-500"
                            : role.authority_level >= 4
                            ? "bg-blue-500"
                            : "bg-slate-400"
                        }`}
                      >
                        {role.authority_level}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{role.display_name}</span>
                          {getRoleBadge(role)}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{role.description}</p>
                        {role.can_override && role.can_override.length > 0 && (
                          <p className="text-xs text-blue-600 mt-1">
                            Can override: {role.can_override.join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Assigned</p>
                          <p className="font-medium text-slate-900">{role.assigned_count}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedRole(role);
                            setAuthorityLevel(role.authority_level);
                            setCanOverride(role.can_override || []);
                            setAuthorityDialog(true);
                          }}
                        >
                          <Settings2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Override Assignment Dialog */}
      <Dialog open={overrideDialog} onOpenChange={() => { setOverrideDialog(false); setOverrideUserId(""); setOverrideRoleId(""); setOverrideReason(""); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-amber-600" />
              Override Role Assignment
            </DialogTitle>
            <DialogDescription>
              As Institute Owner, you can directly assign any role to any staff member,
              bypassing normal approval workflows.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Staff Member</label>
              <Select value={overrideUserId} onValueChange={setOverrideUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select staff member" />
                </SelectTrigger>
                <SelectContent>
                  {staffMembers.map((staff) => (
                    <SelectItem key={staff.id} value={staff.id}>
                      {staff.name} ({staff.department || "No dept"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Role to Assign</label>
              <Select value={overrideRoleId} onValueChange={setOverrideRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles
                    .filter((r) => r.status === "active")
                    .map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.display_name} {role.is_protected ? "🔒" : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Reason for Override</label>
              <Textarea
                placeholder="Explain why this override is necessary..."
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOverrideDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleOverrideAssignment}
              disabled={actionLoading || !overrideUserId || !overrideRoleId || !overrideReason}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Assign Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend Role Dialog */}
      <Dialog open={suspendDialog} onOpenChange={() => { setSuspendDialog(false); setSelectedRole(null); setSuspendReason(""); setSuspendDuration(undefined); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-600" />
              {selectedRole?.status === "suspended" ? "Reinstate" : "Suspend"} Role
            </DialogTitle>
            <DialogDescription>
              {selectedRole?.status === "suspended"
                ? `Reinstate the "${selectedRole?.display_name}" role to allow its use again.`
                : `Suspending "${selectedRole?.display_name}" will prevent it from being assigned and deactivate current assignments.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedRole?.is_protected && selectedRole?.status !== "suspended" && (
              <Alert className="bg-red-50 border-red-200">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <AlertDescription className="text-red-700 text-sm">
                  Warning: This is a protected role. Suspending it may affect critical operations.
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Reason</label>
              <Textarea
                placeholder={`Why are you ${selectedRole?.status === "suspended" ? "reinstating" : "suspending"} this role?`}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                rows={3}
              />
            </div>

            {selectedRole?.status !== "suspended" && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Duration (days, leave empty for indefinite)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  placeholder="Indefinite"
                  value={suspendDuration || ""}
                  onChange={(e) => setSuspendDuration(e.target.value ? parseInt(e.target.value) : undefined)}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSuspendRole}
              disabled={actionLoading || !suspendReason}
              className={selectedRole?.status === "suspended" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
            >
              {actionLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : selectedRole?.status === "suspended" ? (
                <CheckCircle className="w-4 h-4 mr-2" />
              ) : (
                <Ban className="w-4 h-4 mr-2" />
              )}
              {selectedRole?.status === "suspended" ? "Reinstate" : "Suspend"} Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Authority Level Dialog */}
      <Dialog open={authorityDialog} onOpenChange={() => { setAuthorityDialog(false); setSelectedRole(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpDown className="w-5 h-5 text-amber-600" />
              Set Authority Level
            </DialogTitle>
            <DialogDescription>
              Configure the authority level for &quot;{selectedRole?.display_name}&quot;.
              Higher levels can override lower ones.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700">Authority Level</label>
                <span className="text-2xl font-bold text-amber-600">{authorityLevel}</span>
              </div>
              <input
                type="range"
                value={authorityLevel}
                onChange={(e) => setAuthorityLevel(parseInt(e.target.value))}
                min={1}
                max={9}
                step={1}
                className="w-full accent-amber-600"
              />
              <div className="flex justify-between text-xs text-slate-400">
                <span>1 - Lowest</span>
                <span>5 - Medium</span>
                <span>9 - Highest</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Can Override Roles</label>
              <div className="max-h-40 overflow-y-auto space-y-2 border rounded-lg p-3">
                {roles
                  .filter((r) => r.id !== selectedRole?.id && r.authority_level < authorityLevel)
                  .map((role) => (
                    <label key={role.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canOverride.includes(role.name)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCanOverride([...canOverride, role.name]);
                          } else {
                            setCanOverride(canOverride.filter((r) => r !== role.name));
                          }
                        }}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="text-sm text-slate-700">{role.display_name}</span>
                      <Badge variant="outline" className="text-xs ml-auto">
                        Level {role.authority_level}
                      </Badge>
                    </label>
                  ))}
                {roles.filter((r) => r.id !== selectedRole?.id && r.authority_level < authorityLevel).length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-2">
                    No roles with lower authority level
                  </p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAuthorityDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSetAuthorityLevel}
              disabled={actionLoading}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
              Save Authority Level
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Custom Role Dialog */}
      <Dialog open={createRoleDialog} onOpenChange={() => { setCreateRoleDialog(false); setNewRoleName(""); setNewRoleDescription(""); setNewRolePermissions([]); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-amber-600" />
              Create Custom Role
            </DialogTitle>
            <DialogDescription>
              Create a new custom role with specific permissions. Custom roles can be assigned to staff members.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Role Name *</label>
              <Input
                placeholder="e.g., Lab Assistant, Sports Coach..."
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
              />
              <p className="text-xs text-slate-400">
                Will be stored as: <code className="bg-slate-100 px-1 rounded">{newRoleName.trim().toLowerCase().replace(/\s+/g, "_") || "role_name"}</code>
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Description</label>
              <Textarea
                placeholder="Describe the responsibilities of this role..."
                value={newRoleDescription}
                onChange={(e) => setNewRoleDescription(e.target.value)}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Permissions</label>
              <div className="max-h-48 overflow-y-auto space-y-2 border rounded-lg p-3">
                {[
                  "view_dashboard", "manage_students", "manage_staff", "manage_attendance",
                  "manage_grades", "manage_exams", "manage_finance", "manage_library",
                  "manage_transport", "manage_cafeteria", "manage_inventory", "view_reports",
                  "manage_timetable", "manage_communication", "manage_documents",
                  "manage_admissions", "manage_payroll", "manage_hostel",
                ].map((perm) => (
                  <label key={perm} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRolePermissions.includes(perm)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewRolePermissions([...newRolePermissions, perm]);
                        } else {
                          setNewRolePermissions(newRolePermissions.filter((p) => p !== perm));
                        }
                      }}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-sm text-slate-700 capitalize">{perm.replace(/_/g, " ")}</span>
                  </label>
                ))}
              </div>
              {newRolePermissions.length > 0 && (
                <p className="text-xs text-amber-600">{newRolePermissions.length} permission(s) selected</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateRoleDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateRole}
              disabled={actionLoading || !newRoleName.trim()}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Create Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
