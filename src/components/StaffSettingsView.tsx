import React, { useState } from 'react';
import {
  Building2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { UserRole } from '../types/pos';
import { ROLE_LABELS } from '../utils/format';

export function StaffSettingsView() {
  const {
    authUser,
    db,
    busy,
    activeStaff,
    switchStaff,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    updateSettings,
    resetDemoData,
  } = usePos();

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('waiter');
  const [pin, setPin] = useState('5555');
  const [shiftLabel, setShiftLabel] = useState('Evening Shift');
  const [phone, setPhone] = useState('0300-0000000');

  const [taxRate, setTaxRate] = useState(
    String(db?.settings.defaultTaxRate ?? 13)
  );
  const [restaurantName, setRestaurantName] = useState(
    db?.settings.restaurantName ?? ''
  );
  const [receiptFooter, setReceiptFooter] = useState(
    db?.settings.receiptFooter ?? ''
  );

  if (!db) return null;

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await addStaffMember({
      name: name.trim(),
      role,
      pin: pin.trim() || '0000',
      branchId: db!.settings.activeBranchId,
      active: true,
      shiftLabel: shiftLabel.trim() || 'Standard Shift',
      phone: phone.trim() || '0300-0000000',
    });
    if (ok) {
      setName('');
      setStaffModalOpen(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await updateSettings({
      restaurantName: restaurantName.trim() || db!.settings.restaurantName,
      defaultTaxRate: Math.min(50, Math.max(0, Number(taxRate) || 0)),
      receiptFooter: receiptFooter.trim() || db!.settings.receiptFooter,
    });
  }

  return (
    <div className="space-y-6">
      {authUser && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs">
          <div>
            <div className="font-semibold text-slate-900">
              Authenticated Workspace Owner: {authUser.name}
            </div>
            <div className="mt-0.5 text-slate-500">
              {authUser.email} · All menu, order, inventory, and financial data
              is isolated to your account
            </div>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            Workspace ID: {authUser.id}
          </span>
        </div>
      )}

      {/* Staff & Role Access Section */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Employees &amp; Role-Based Access
            </h2>
            <p className="text-xs text-slate-500">
              Manage staff accounts, POS PIN codes, and test role permissions live
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStaffModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Staff Member
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                <th className="px-5 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Shift Assignment</th>
                <th className="px-4 py-3 font-medium">PIN</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.staff.map((member) => {
                const isCurrent = activeStaff?.id === member.id;
                return (
                  <tr key={member.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {member.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {member.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`Role for ${member.name}`}
                        value={member.role}
                        disabled={busy}
                        onChange={(e) =>
                          updateStaffMember(member.id, {
                            role: e.target.value as UserRole,
                          })
                        }
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {member.shiftLabel}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-700">
                      {member.pin}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        disabled={busy || isCurrent}
                        onClick={() =>
                          updateStaffMember(member.id, {
                            active: !member.active,
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                          member.active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {member.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!member.active || isCurrent}
                          onClick={() => switchStaff(member.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isCurrent
                              ? 'border-teal-200 bg-teal-50 text-teal-800'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40'
                          }`}
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {isCurrent ? 'Signed In' : 'Switch To'}
                        </button>
                        {!isCurrent && db.staff.length > 1 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => deleteStaffMember(member.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${member.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Settings & Multi-Branch Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-teal-700"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-slate-900">
              Tax, Branding &amp; Receipt Configuration
            </h2>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium text-slate-700">
                Restaurant / Brand Name
              </label>
              <input
                type="text"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">
                Configurable Sindh Sales Tax / GST (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-32 rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">
                Thermal Receipt Footer Message
              </label>
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo Dataset
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              Save Settings
            </button>
          </div>
        </form>

        {/* Multi-Branch Architecture */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Multi-Branch Network
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Select an active restaurant branch for orders, reporting, and SRB
            receipts
          </p>

          <div className="mt-4 space-y-2.5">
            {db.branches.map((branch) => {
              const active = branch.id === db.settings.activeBranchId;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => updateSettings({ activeBranchId: branch.id })}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-teal-600 bg-teal-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {branch.name} · {branch.city}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {branch.address}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      {branch.phone} · {branch.srbNumber}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold ${
                      active ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  >
                    {active ? 'Active' : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Add Staff Modal */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-staff-title"
        >
          <form
            onSubmit={handleAddStaff}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="add-staff-title"
                className="text-base font-semibold text-slate-900"
              >
                Add Team Member
              </h2>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hamza Abbasi"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900"
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    POS PIN Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Shift Assignment
                  </label>
                  <input
                    type="text"
                    value={shiftLabel}
                    onChange={(e) => setShiftLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Create Staff Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
