"use client";

import { Helmet } from "react-helmet-async";
import { useLanguage } from "@/context/LanguageContext";

export default function PayslipPage() {
  const { t } = useLanguage();
  return (
    <>
      <Helmet>
        <title>{t("Payslip")} | EuITSols HRMS</title>
      </Helmet>
      <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t("Payslip")}</h2>
        <p className="text-xs text-slate-500">
          {t("View and download your monthly payslips")}
        </p>
      </div>
      <div className="p-12 bg-white rounded-2xl border border-slate-200 text-center text-slate-600 text-base font-medium">
        {t("Coming soon")}
      </div>
      </div>
    </>
  );
}
