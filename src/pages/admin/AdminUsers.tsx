import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  AlertCircle,
  CheckCircle2,
  Edit,
  X,
  Shield,
  Coins,
  KeyRound,
  PlusCircle,
  Trash2,
  Check,
} from 'lucide-react';
import { AdminUser, CustomRole, AdminPermissionKey } from '../../types';
import {
  apiClient,
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_CUSTOM_ROLES,
  getEffectivePermissions,
} from '../../lib/api';

export const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<CustomRole[]>(DEFAULT_CUSTOM_ROLES);
  const [loading, setLoading] = useState(true);

  // User Create / Edit Form state
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Role Create / Rename Form state ("Create New Role" button)
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  // Give Access for Accounts Modal state ("Give Access for Accounts" button)
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [selectedAccessUserId, setSelectedAccessUserId] = useState<string>('');
  const [accessRoleSlug, setAccessRoleSlug] = useState<string>('admin');
  const [accessPortal, setAccessPortal] = useState<'admin' | 'referrer' | 'staff001'>('admin');
  const [accessPermissions, setAccessPermissions] = useState<AdminPermissionKey[]>([
    'dashboard',
    'jobs',
    'referrers',
    'requests',
    'messages',
    'community',
    'activity',
  ]);

  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [userFormData, setUserFormData] = useState({
    username: '',
    email: '',
    full_name: '',
    password: '',
    phone: '',
    role: 'admin',
    is_active: true,
    permissions: ['dashboard', 'jobs', 'referrers', 'requests', 'messages', 'community', 'activity'] as AdminPermissionKey[],
  });

  const [roleFormData, setRoleFormData] = useState({
    name: '',
    portal: 'admin' as 'admin' | 'referrer' | 'staff001',
    description: '',
    permissions: ['dashboard', 'jobs', 'requests', 'messages'] as AdminPermissionKey[],
  });

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [usersData, rolesData] = await Promise.all([
        apiClient.getAdminUsers(),
        apiClient.getCustomRoles(),
      ]);
      if (usersData) setUsers(usersData);
      if (rolesData && rolesData.length > 0) setRoles(rolesData);
    } catch (err: any) {
      console.error(err);
      setLoadError(err?.message || 'Failed to load user accounts and roles. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ==========================================
  // 1. CREATE / RENAME ROLE HANDLERS
  // ==========================================
  const handleOpenCreateRole = () => {
    setEditingRoleId(null);
    setRoleFormData({
      name: '',
      portal: 'admin',
      description: '',
      permissions: ['dashboard', 'jobs', 'requests', 'messages'],
    });
    setError(null);
    setSuccessMsg(null);
    setShowRoleForm(true);
    setShowUserForm(false);
    setShowAccessModal(false);
  };

  const handleOpenEditRole = (role: CustomRole) => {
    setEditingRoleId(role.id);
    setRoleFormData({
      name: role.name,
      portal: role.portal,
      description: role.description || '',
      permissions: [...(role.permissions || [])],
    });
    setError(null);
    setSuccessMsg(null);
    setShowRoleForm(true);
    setShowUserForm(false);
    setShowAccessModal(false);
  };

  const toggleRolePermission = (permKey: AdminPermissionKey) => {
    const exists = roleFormData.permissions.includes(permKey);
    const updated = exists
      ? roleFormData.permissions.filter((p) => p !== permKey)
      : [...roleFormData.permissions, permKey];
    setRoleFormData({ ...roleFormData, permissions: updated });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.saveCustomRole(editingRoleId, roleFormData);
      if (!res.success) throw new Error(res.error || 'Failed to save role.');
      setShowRoleForm(false);
      setEditingRoleId(null);
      setSuccessMsg(
        editingRoleId
          ? `Role "${res.role?.name}" renamed/updated and synced with assigned user accounts.`
          : `New custom role "${res.role?.name}" created and ready to assign.`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteRole = async (role: CustomRole) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.deleteCustomRole(role.id);
      if (!res.success) throw new Error(res.error || 'Could not delete role.');
      setSuccessMsg(`Deleted custom role "${role.name}".`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  // ==========================================
  // 2. GIVE ACCESS FOR ACCOUNTS HANDLERS
  // ==========================================
  const handleOpenGiveAccess = (targetUser?: AdminUser) => {
    const chosenUser = targetUser || users[0];
    if (!chosenUser) return;

    const matchedRole = roles.find((r) => r.slug === chosenUser.role || r.id === chosenUser.role);
    const effectivePerms = getEffectivePermissions(chosenUser, roles);

    setSelectedAccessUserId(chosenUser.id);
    setAccessRoleSlug(chosenUser.role);
    setAccessPortal(
      chosenUser.portal_access ||
        matchedRole?.portal ||
        (chosenUser.role === 'referrer' ? 'referrer' : 'admin')
    );
    setAccessPermissions(effectivePerms);
    setError(null);
    setSuccessMsg(null);
    setShowAccessModal(true);
    setShowRoleForm(false);
    setShowUserForm(false);
  };

  const handleSelectAccessUserChange = (uid: string) => {
    setSelectedAccessUserId(uid);
    const u = users.find((item) => item.id === uid);
    if (!u) return;
    const matchedRole = roles.find((r) => r.slug === u.role || r.id === u.role);
    setAccessRoleSlug(u.role);
    setAccessPortal(
      u.portal_access || matchedRole?.portal || (u.role === 'referrer' ? 'referrer' : 'admin')
    );
    setAccessPermissions(getEffectivePermissions(u, roles));
  };

  const handleAccessRoleChange = (slug: string) => {
    setAccessRoleSlug(slug);
    const matchedRole = roles.find((r) => r.slug === slug || r.id === slug);
    if (matchedRole) {
      setAccessPortal(matchedRole.portal);
      setAccessPermissions([...matchedRole.permissions]);
    }
  };

  const toggleAccessPermission = (permKey: AdminPermissionKey) => {
    const exists = accessPermissions.includes(permKey);
    setAccessPermissions(
      exists
        ? accessPermissions.filter((p) => p !== permKey)
        : [...accessPermissions, permKey]
    );
  };

  const handleSaveAccountAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!selectedAccessUserId) return;

    try {
      const matchedRole = roles.find((r) => r.slug === accessRoleSlug || r.id === accessRoleSlug);
      const res = await apiClient.updateUserRoleAndAccess(selectedAccessUserId, {
        role: accessRoleSlug,
        role_name: matchedRole?.name || accessRoleSlug,
        portal_access: accessPortal,
        permissions: accessPermissions,
      });
      if (!res.success) throw new Error(res.error || 'Failed to update account access.');
      setShowAccessModal(false);
      setSuccessMsg(
        `Updated role & module permissions for "${res.user?.full_name}" (${res.user?.role_name || res.user?.role}).`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  // ==========================================
  // 3. CREATE / EDIT USER ACCOUNT HANDLERS
  // ==========================================
  const handleOpenCreateUser = (presetRole = 'admin') => {
    const matchedRole = roles.find((r) => r.slug === presetRole) || DEFAULT_CUSTOM_ROLES[1];
    setEditingUserId(null);
    setUserFormData({
      username: '',
      email: '',
      full_name: '',
      password: '',
      phone: '',
      role: presetRole,
      is_active: true,
      permissions: [...(matchedRole?.permissions || ['dashboard'])],
    });
    setError(null);
    setSuccessMsg(null);
    setShowUserForm(true);
    setShowRoleForm(false);
    setShowAccessModal(false);
  };

  const handleOpenEditUser = (u: AdminUser) => {
    setEditingUserId(u.id);
    setUserFormData({
      username: u.username || '',
      email: u.email || '',
      full_name: u.full_name || '',
      password: '',
      phone: u.phone || '',
      role: u.role,
      is_active: Boolean(u.is_active),
      permissions: getEffectivePermissions(u, roles),
    });
    setError(null);
    setSuccessMsg(null);
    setShowUserForm(true);
    setShowRoleForm(false);
    setShowAccessModal(false);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      const matchedRole = roles.find((r) => r.slug === userFormData.role);
      const res = await apiClient.saveUserAccount('super_admin', editingUserId, {
        ...userFormData,
        role_name: matchedRole?.name || userFormData.role,
        portal_access: matchedRole?.portal || (userFormData.role === 'referrer' ? 'referrer' : 'admin'),
      });
      if (!res.success) throw new Error(res.error || 'Failed to save user account');
      setShowUserForm(false);
      setEditingUserId(null);
      setSuccessMsg(
        editingUserId
          ? `Updated account "${userFormData.full_name}".`
          : `Created new ${matchedRole?.name || userFormData.role} account "${userFormData.full_name}".`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    try {
      await apiClient.toggleAdminUserStatus(userId, !currentStatus);
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUsers = users.filter((u) =>
    roleFilter === 'all' ? true : u.role === roleFilter
  );

  const getRoleDisplayName = (roleSlug: string, fallbackName?: string | null) => {
    const matched = roles.find((r) => r.slug === roleSlug || r.id === roleSlug);
    if (matched) return matched.name;
    if (fallbackName) return fallbackName;
    return roleSlug.replace(/_/g, ' ');
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Admin Accounts, Custom Roles & Permissions
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create new user roles, rename roles, attach module permissions, and give access to accounts without changing source code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenCreateRole}
            className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create New Role</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenGiveAccess()}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4 text-amber-400" />
            <span>Give Access for Accounts</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateUser('admin')}
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Admin / Staff</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateUser('referrer')}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Coins className="w-4 h-4" />
            <span>Add Referrer</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* PANEL A: CREATE NEW ROLE / RENAME ROLE & ATTACH PERMISSIONS         */}
      {/* =================================================================== */}
      {showRoleForm && (
        <form
          onSubmit={handleSaveRole}
          className="bg-white p-6 rounded-2xl border-2 border-purple-200 space-y-5 shadow-xs"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-600" />
              <h3 className="text-sm font-bold text-slate-900">
                {editingRoleId
                  ? 'Rename Role & Update Attached Permissions'
                  : 'Create New User Role & Attach Permissions'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowRoleForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Role Title / Display Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. HR Moderator, Finance Manager"
                value={roleFormData.name}
                onChange={(e) => setRoleFormData({ ...roleFormData, name: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Target Dashboard Portal *
              </label>
              <select
                value={roleFormData.portal}
                onChange={(e) =>
                  setRoleFormData({
                    ...roleFormData,
                    portal: e.target.value as 'admin' | 'referrer',
                  })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              >
                <option value="admin">Admin Dashboard (/editme)</option>
                <option value="referrer">Referrer CRM Portal (/referrer)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Short Role Description
              </label>
              <input
                type="text"
                placeholder="What can this role do?"
                value={roleFormData.description}
                onChange={(e) =>
                  setRoleFormData({ ...roleFormData, description: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {roleFormData.portal === 'admin' && (
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-slate-800 block">
                Select Allowed Admin Dashboard Modules & Permissions:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ALL_ADMIN_PERMISSIONS.map((perm) => {
                  const checked = roleFormData.permissions.includes(perm.key);
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      onClick={() => toggleRolePermission(perm.key)}
                      className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        checked
                          ? 'bg-purple-50/80 border-purple-300 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                          checked
                            ? 'bg-purple-600 text-white'
                            : 'bg-white border border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold">{perm.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {perm.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowRoleForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs px-5 py-2.5 rounded-lg cursor-pointer"
            >
              {editingRoleId ? 'Save Role & Sync Accounts' : 'Create Role & Save Permissions'}
            </button>
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* PANEL B: GIVE ACCESS FOR ACCOUNTS MODAL / BUILDER                   */}
      {/* =================================================================== */}
      {showAccessModal && (
        <form
          onSubmit={handleSaveAccountAccess}
          className="bg-white p-6 rounded-2xl border-2 border-slate-800 space-y-5 shadow-xs"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900">
                Give Access for Account (Assign Role & Custom Module Permissions)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowAccessModal(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                1. Select User Account *
              </label>
              <select
                value={selectedAccessUserId}
                onChange={(e) => handleSelectAccessUserChange(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} (@{u.username} · {u.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                2. Assign User Role *
              </label>
              <select
                value={accessRoleSlug}
                onChange={(e) => handleAccessRoleChange(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.slug}>
                    {r.name} (/{r.portal})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                3. Dashboard Portal Access *
              </label>
              <select
                value={accessPortal}
                onChange={(e) => setAccessPortal(e.target.value as 'admin' | 'referrer')}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              >
                <option value="admin">Admin Dashboard (/editme)</option>
                <option value="referrer">Referrer CRM Portal (/referrer)</option>
              </select>
            </div>
          </div>

          {accessPortal === 'admin' && (
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-slate-800 block">
                4. Fine-Tune Module Access Permissions for This Account:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ALL_ADMIN_PERMISSIONS.map((perm) => {
                  const checked = accessPermissions.includes(perm.key);
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      onClick={() => toggleAccessPermission(perm.key)}
                      className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        checked
                          ? 'bg-blue-50/80 border-blue-300 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                          checked
                            ? 'bg-blue-600 text-white'
                            : 'bg-white border border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold">{perm.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {perm.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAccessModal(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2.5 rounded-lg cursor-pointer"
            >
              Save Account Role & Access Permissions
            </button>
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* PANEL C: CREATE / EDIT USER ACCOUNT FORM                            */}
      {/* =================================================================== */}
      {showUserForm && (
        <form
          onSubmit={handleSaveUser}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              {editingUserId ? 'Edit User Account & Role' : 'Create New Authorized User Account'}
            </h3>
            <button
              type="button"
              onClick={() => setShowUserForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Nimal Perera"
                value={userFormData.full_name}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, full_name: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Username *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. nimal_admin"
                value={userFormData.username}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, username: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Google / Login Email *
              </label>
              <input
                type="email"
                required
                placeholder="user@jobsmart.lk"
                value={userFormData.email}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, email: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                {editingUserId ? 'Type anything here to email a password reset link' : 'Login Password *'}
              </label>
              <input
                type="text"
                required={!editingUserId}
                placeholder="At least 8 characters"
                value={userFormData.password}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, password: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Phone / Contact Number
              </label>
              <input
                type="text"
                placeholder="077 123 4567"
                value={userFormData.phone}
                onChange={(e) =>
                  setUserFormData({ ...userFormData, phone: e.target.value })
                }
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                User Role & Dashboard Access *
              </label>
              <select
                value={userFormData.role}
                onChange={(e) => {
                  const selectedSlug = e.target.value;
                  const matched = roles.find((r) => r.slug === selectedSlug);
                  setUserFormData({
                    ...userFormData,
                    role: selectedSlug,
                    permissions: matched ? [...matched.permissions] : userFormData.permissions,
                  });
                }}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.slug}>
                    {r.name} (/{r.portal} dashboard)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowUserForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-5 py-2.5 rounded-lg cursor-pointer"
            >
              {editingUserId ? 'Save Account Changes' : 'Create User Account'}
            </button>
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* ROLES & PERMISSIONS OVERVIEW CARDS                                  */}
      {/* =================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Configured Roles & Permission Profiles ({roles.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              Click "Rename / Edit Permissions" on any role to customize its name or attached dashboard modules.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreateRole}
            className="text-xs font-bold text-purple-700 hover:text-purple-800 flex items-center gap-1 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Create New Role</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {roles.map((role) => (
            <div
              key={role.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    {role.name}
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-slate-500">
                    /{role.portal}
                  </span>
                </div>
                {role.description && (
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {role.description}
                  </p>
                )}
                <div className="pt-1 text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-700">Access: </span>
                  {role.portal === 'referrer'
                    ? 'Referrer CRM Portal (500 LKR/job)'
                    : role.permissions.length === ALL_ADMIN_PERMISSIONS.length
                    ? `All ${ALL_ADMIN_PERMISSIONS.length} Admin Modules & Actions`
                    : `${role.permissions.length} Modules / Actions (${role.permissions.join(' · ')})`}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => handleOpenEditRole(role)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:text-purple-900 cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>Rename / Edit Permissions</span>
                </button>

                {!role.is_system && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRole(role)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Role Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setRoleFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            roleFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Accounts ({users.length})
        </button>
        {roles.map((r) => {
          const count = users.filter((u) => u.role === r.slug).length;
          return (
            <button
              key={r.id}
              onClick={() => setRoleFilter(r.slug)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                roleFilter === r.slug
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {r.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Full Name & Contact</th>
                <th className="py-3 px-4">Username & Email</th>
                <th className="py-3 px-4">Role & Attached Permissions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Loading user accounts...
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const effectivePerms = getEffectivePermissions(u, roles);
                  const roleLabel = getRoleDisplayName(u.role, u.role_name);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{u.full_name}</div>
                        {u.phone && <div className="text-[11px] text-slate-400">{u.phone}</div>}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-mono text-slate-800 font-semibold">@{u.username}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{roleLabel}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            · /{u.portal_access || (u.role === 'referrer' ? 'referrer' : 'admin')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {u.role === 'referrer' && u.portal_access !== 'admin'
                            ? 'Referrer CRM Portal'
                            : `${effectivePerms.length} active modules`}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            u.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenGiveAccess(u)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:bg-purple-50 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Give Access</span>
                          </button>
                          <button
                            onClick={() => handleOpenEditUser(u)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleToggleActive(u.id, Boolean(u.is_active))}
                            className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1 bg-slate-100 rounded-lg cursor-pointer"
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
