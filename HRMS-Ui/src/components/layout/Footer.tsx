"use client";

import { useLanguage } from "@/context/LanguageContext";

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="py-4 px-6 border-t border-slate-200 text-center text-xs text-slate-400 bg-white">
      © 2026 EuITSols. {t("All rights reserved.")}
    </footer>
  );
}
