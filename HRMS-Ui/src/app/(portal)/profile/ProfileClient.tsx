"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";
import apiClient from "@/services/api.client";
import { useLanguage } from "@/context/LanguageContext";
import { PASSWORD_PATTERN, PASSWORD_POLICY_LABEL } from "@/lib/passwordPolicy";

export default function ProfileClient() {
  const { t } = useLanguage();
  const { user, role, loading, refresh } = useAuth();

  if (loading) {
    return <div className="p-6 text-slate-500">{t("Loading profile...")}</div>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t("My Profile")}</h2>
        <p className="text-xs text-slate-500">{t("Manage your personal credentials and view assigned privileges")}</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400">{t("Username")}</label>
            <p className="font-semibold text-slate-800">{user?.name || "N/A"}</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">{t("Email Address")}</label>
            <p className="font-semibold text-slate-800">{user?.email}</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">{t("System Role")}</label>
            <p className="font-semibold text-sky-600">{role}</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">{t("Account ID")}</label>
            <p className="font-mono text-xs text-slate-500">{user?.id}</p>
          </div>
        </div>
      </div>

      {user?.mustChangePassword !== false && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {t("Please change your password to secure your account.")} {t("This reminder will remain until your password is changed.")}
        </div>
      )}

      <ProfileUpdateForms
        initialName={user?.name || ""}
        refreshUser={refresh}
      />
    </div>
  );
}

function ProfileUpdateForms({
  initialName,
  refreshUser,
}: {
  initialName: string;
  refreshUser: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(initialName);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleUpdateName = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await apiClient.put("/employees/me", { name: name.trim() });
      await refreshUser();
      window.dispatchEvent(new Event("auth-user-updated"));
      setMsg({ type: "success", text: t("Username updated successfully.") });
    } catch {
      setMsg({ type: "error", text: t("Failed to update username.") });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await apiClient.post("/profile/password", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      await refreshUser();
      window.dispatchEvent(new Event("auth-user-updated"));
      setMsg({ type: "success", text: t("Password changed successfully.") });
    } catch {
      setMsg({ type: "error", text: t("Failed to change password. Check your current password.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 mt-6">
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`px-4 py-3 rounded-xl text-sm border ${
            msg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      <form
        onSubmit={handleUpdateName}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900">{t("Update Username")}</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={t("Enter new username")}
            placeholder={t("Enter new username")}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {t("Save Username")}
          </button>
        </div>
      </form>

      <form
        id="change-password"
        onSubmit={handleChangePassword}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900">{t("Change Password")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            aria-label={t("Current password")}
            placeholder={t("Current password")}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          <input
            type="password"
            required
            minLength={12}
            maxLength={128}
            pattern={PASSWORD_PATTERN}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            aria-label={t(PASSWORD_POLICY_LABEL)}
            placeholder={t(PASSWORD_POLICY_LABEL)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 disabled:opacity-50"
          >
            {t("Update Password")}
          </button>
        </div>
      </form>
    </div>
  );
}
