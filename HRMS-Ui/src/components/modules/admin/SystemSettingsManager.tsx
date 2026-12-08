"use client";

import { useState } from "react";
import {
  LuBuilding2,
  LuClock,
  LuShieldCheck,
  LuSave,
  LuCheck,
  LuGlobe,
  LuMail,
  LuBadgeDollarSign,
  LuSlidersHorizontal,
} from "react-icons/lu";

type SettingsTab = "org" | "policy" | "security";

export default function SystemSettingsManager() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("org");
  const [toastMessage, setToastMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // Organization settings state
  const [orgSettings, setOrgSettings] = useState({
    companyName: "EuITSols",
    domain: "euitsols.com",
    contactEmail: "admin@euitsols.com",
    timezone: "Asia/Dhaka (GMT+6)",
    currency: "BDT (৳)",
  });

  // Policy settings state
  const [policySettings, setPolicySettings] = useState({
    workHoursDaily: "8",
    gracePeriodMins: "15",
    overtimeThresholdMins: "30",
    workWeek: "sun-thu",
    enableAutoCheckOut: true,
  });

  // Security settings state
  const [securitySettings, setSecuritySettings] = useState({
    sessionExpiryDays: "7",
    passwordMinLength: "8",
    enforceStrongPassword: true,
    allowRegistration: false,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setToastMessage("Settings updated successfully!");
      setTimeout(() => setToastMessage(""), 4000);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold animate-fade-in border border-slate-700">
          <LuCheck className="text-emerald-400 text-base" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            System Settings
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Global organization identity, work schedule policies, and platform security rules.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-[#0084f4] hover:bg-sky-600 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition self-start sm:self-auto disabled:opacity-50"
        >
          <LuSave className="text-base" />
          <span>{saving ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab("org")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === "org"
              ? "bg-[#0084f4] text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
          }`}
        >
          <LuBuilding2 className="text-base" />
          <span>Organization Profile</span>
        </button>

        <button
          onClick={() => setActiveTab("policy")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === "policy"
              ? "bg-[#0084f4] text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
          }`}
        >
          <LuClock className="text-base" />
          <span>Work & Attendance Policies</span>
        </button>

        <button
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === "security"
              ? "bg-[#0084f4] text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
          }`}
        >
          <LuShieldCheck className="text-base" />
          <span>Security & Access Control</span>
        </button>
      </div>

      {/* Tab Panels */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Organization Tab */}
        {activeTab === "org" && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <LuBuilding2 className="text-[#0084f4]" />
              <span>Company Information</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Company Legal Name
                </label>
                <input
                  type="text"
                  value={orgSettings.companyName}
                  onChange={(e) =>
                    setOrgSettings({ ...orgSettings, companyName: e.target.value })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Primary Domain
                </label>
                <div className="relative">
                  <LuGlobe className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={orgSettings.domain}
                    onChange={(e) =>
                      setOrgSettings({ ...orgSettings, domain: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  HR & Administrative Email
                </label>
                <div className="relative">
                  <LuMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={orgSettings.contactEmail}
                    onChange={(e) =>
                      setOrgSettings({ ...orgSettings, contactEmail: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Default Currency
                </label>
                <div className="relative">
                  <LuBadgeDollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={orgSettings.currency}
                    onChange={(e) =>
                      setOrgSettings({ ...orgSettings, currency: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Work Policy Tab */}
        {activeTab === "policy" && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <LuClock className="text-[#0084f4]" />
              <span>Standard Working Policies</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Standard Daily Work Duration (Hours)
                </label>
                <input
                  type="number"
                  value={policySettings.workHoursDaily}
                  onChange={(e) =>
                    setPolicySettings({
                      ...policySettings,
                      workHoursDaily: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Official Work Week Days
                </label>
                <select
                  value={policySettings.workWeek}
                  onChange={(e) =>
                    setPolicySettings({
                      ...policySettings,
                      workWeek: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
                >
                  <option value="sun-thu">Sunday – Thursday (Standard BD)</option>
                  <option value="mon-fri">Monday – Friday (Global Standard)</option>
                  <option value="mon-sat">Monday – Saturday (6 Days)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Grace Period for Arrival (Minutes)
                </label>
                <input
                  type="number"
                  value={policySettings.gracePeriodMins}
                  onChange={(e) =>
                    setPolicySettings({
                      ...policySettings,
                      gracePeriodMins: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Overtime Calculation Threshold (Minutes)
                </label>
                <input
                  type="number"
                  value={policySettings.overtimeThresholdMins}
                  onChange={(e) =>
                    setPolicySettings({
                      ...policySettings,
                      overtimeThresholdMins: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === "security" && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <LuShieldCheck className="text-[#0084f4]" />
              <span>Authentication & Session Security</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Session Expiration (Days)
                </label>
                <input
                  type="number"
                  value={securitySettings.sessionExpiryDays}
                  onChange={(e) =>
                    setSecuritySettings({
                      ...securitySettings,
                      sessionExpiryDays: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Minimum Password Length
                </label>
                <input
                  type="number"
                  value={securitySettings.passwordMinLength}
                  onChange={(e) =>
                    setSecuritySettings({
                      ...securitySettings,
                      passwordMinLength: e.target.value,
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Better-Auth Adapter Engine
                  </p>
                  <p className="text-[11px] text-slate-500">
                    MongoDB native adapter with session cookie cryptography
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  Operational
                </span>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

