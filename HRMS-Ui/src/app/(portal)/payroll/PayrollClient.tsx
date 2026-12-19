"use client";

import { Helmet } from "react-helmet-async";
import { useLanguage } from "@/context/LanguageContext";

export default function PayrollPage() {
  const { t } = useLanguage();
  return (
    <>
      <Helmet>
        <title>{t("Payroll")} | EuITSols HRMS</title>
      </Helmet>
      <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t("Payroll")}</h2>
        <p className="text-xs text-slate-500">
          {t("Manage salary processing, tax deductions, and disbursements")}
        </p>
      </div>
      <div className="p-12 bg-white rounded-2xl border border-slate-200 text-center text-slate-600 text-base font-medium">
        {t("Coming soon")}
      </div>
      </div>
    </>
  );
}
