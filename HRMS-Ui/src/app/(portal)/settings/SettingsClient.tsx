"use client";

import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import settingsService, { UserSettingsData } from "@/services/settings.service";
import { useLanguage } from "@/context/LanguageContext";

const DEFAULT_USER_SETTINGS: UserSettingsData = {
  language: "en",
  dateFormat: "YYYY-MM-DD",
};

export default function SettingsPage() {
  const { t, setLanguage } = useLanguage();
  const [form, setForm] = useState<UserSettingsData>(DEFAULT_USER_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const applyPreferences = (prefs: UserSettingsData) => {
    setLanguage(prefs.language === "bn" ? "bn" : "en");
  };

  useEffect(() => {
    settingsService
      .getUserSettings()
      .then((res) => {
        if (res.data) {
          const loaded: UserSettingsData = {
            language: res.data.language ?? "en",
            dateFormat: res.data.dateFormat ?? "YYYY-MM-DD",
          };
          setForm(loaded);
          applyPreferences(loaded);
        }
      })
      .catch(() => {
        setMessage({ type: "error", text: "Failed to load user settings." });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await settingsService.updateUserSettings(form);
      applyPreferences(form);
      setMessage({
        type: "success",
        text: "Preferences saved successfully.",
      });
    } catch {
      setMessage({ type: "error", text: "Failed to save preferences." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t("Settings")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6 max-w-3xl">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Settings")}</h2>
          <p className="text-xs text-slate-500">
            {t("Manage your personal preferences and display format")}
          </p>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl text-sm border ${
              message.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {t(message.text)}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
        >
          {loading ? (
            <p className="text-sm text-slate-500">{t("Loading preferences...")}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t("Language")}
                  </label>
                  <select
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="en">{t("English")}</option>
                    <option value="bn">{t("বাংলা")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t("Date Format")}
                  </label>
                  <select
                    value={form.dateFormat}
                    onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? t("Saving...") : t("Save Preferences")}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
}
