"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useLanguage } from "@/context/LanguageContext";

const Reset = () => {
    const { t } = useLanguage();

    return (
        <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5">
            <section className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <Image
                    src="/site_logo.svg"
                    width={160}
                    height={160}
                    alt="EuITSols logo"
                    className="mx-auto h-15 w-auto"
                    priority
                />
                <div className="space-y-2">
                    <h1 className="text-2xl font-semibold text-slate-900">{t("Password reset")}</h1>
                    <p className="text-sm text-slate-600">
                        {t("Self-service password reset is unavailable. Contact your HR or system administrator for help.")}
                    </p>
                </div>
                <Link
                    href="/login"
                    className="inline-flex rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                >
                    {t("Return to sign in")}
                </Link>
            </section>
        </main>
    );
};

export default Reset;
