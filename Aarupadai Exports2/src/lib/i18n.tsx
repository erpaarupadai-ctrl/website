import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "en" | "ta";

const DICTIONARY = {
  en: {
    "app.name": "Aarupadai Export",
    "app.tagline": "Karur Textile ERP & AI Gatekeeper",
    "nav.dashboard": "Dashboard",
    "nav.purchase_orders": "Purchase Orders",
    "nav.stitching": "Stitching",
    "nav.receive": "Receive Bill",
    "nav.bills": "Bills",
    "nav.fabric_tracker": "Fabric Tracker",
    "nav.qc": "QC",
    "nav.payments": "Payments",
    "nav.vendors": "Vendors",
    "nav.reports": "Reports",
    "nav.admin": "Admin",
    "nav.more": "More",
    "nav.scan": "Scan QR",
    "common.search": "Search bills, POs, lots, vendors...",
    "common.loading": "Loading...",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.approve": "Approve",
    "common.reject": "Reject",
    "common.export_csv": "Export CSV",
    "common.print": "Print",
    "common.logout": "Sign Out",
    "receive.title": "Receive Bill (Zero-Typing Gate)",
    "receive.subtitle": "Photograph supplier bill or job-work challan. AI extracts and verifies automatically.",
    "receive.take_photo": "Take Photo",
    "receive.upload_gallery": "Upload from Gallery",
    "receive.submit": "Verify & Submit Bill",
    "receive.retake": "Retake Photo",
    "receive.report_admin": "Report to Admin",
    "receive.accept_sticker": "Accept & Generate Sticker",
    "receive.step_uploading": "Uploading",
    "receive.step_reading": "Reading bill",
    "receive.step_checking": "Checking",
    "receive.bill_denied": "BILL DENIED",
    "receive.denied_subtitle": "Strict gate blocked acceptance. Staff cannot edit or override failed checks.",
    "receive.all_passed": "ALL 4 CHECKS PASSED",
    "receive.queued_offline": "Saved to offline retry queue — will sync automatically when Wi-Fi returns.",
    "checks.po_authorization": "PO & Authorization",
    "checks.math_tally": "Math & Handwritten Tally",
    "checks.tolerance": "Quantity Tolerance",
    "checks.location_transit": "Location & Transit",
    "qc.title": "Quality Control",
    "qc.queue": "QC Inspection Queue",
    "qc.approve": "Approve Lot",
    "qc.partial": "Partial Approval",
    "qc.reject": "Reject Lot",
    "qc.grade_a": "A Grade (m)",
    "qc.grade_b": "B Grade (m)",
    "qc.grade_reject": "Rejection (m)",
    "qc.defects": "Defect Tags",
    "qc.capture_defect": "Capture Defect Photo",
    "qc.sum_mismatch": "Graded meters (A + B + Reject) must equal received meters.",
  },
  ta: {
    "app.name": "ஆறுபடை எக்ஸ்போர்ட்",
    "app.tagline": "கரூர் டெக்ஸ்டைல் ERP & AI பில் சரிபார்ப்பு",
    "nav.dashboard": "முகப்பு",
    "nav.purchase_orders": "கொள்முதல் ஆணைகள்",
    "nav.stitching": "தையல்",
    "nav.receive": "பில் பெறுதல்",
    "nav.bills": "பில்கள்",
    "nav.fabric_tracker": "துணி கண்காணிப்பு",
    "nav.qc": "தரக் கட்டுப்பாடு",
    "nav.payments": "கட்டணங்கள்",
    "nav.vendors": "விற்பனையாளர்கள்",
    "nav.reports": "அறிக்கைகள்",
    "nav.admin": "நிர்வாகம்",
    "nav.more": "மேலும்",
    "nav.scan": "QR ஸ்கேன்",
    "common.search": "பில், PO, லாட், விற்பனையாளர் தேடுக...",
    "common.loading": "ஏற்றுகிறது...",
    "common.save": "சேமி",
    "common.cancel": "ரத்து செய்",
    "common.approve": "ஒப்புதல் அளி",
    "common.reject": "நிராகரி",
    "common.export_csv": "CSV பதிவிறக்கம்",
    "common.print": "அச்சிடு",
    "common.logout": "வெளியேறு",
    "receive.title": "பில் பெறுதல் (தட்டச்சு இல்லாத நுழைவாயில்)",
    "receive.subtitle": "சப்ளையர் பில் அல்லது சலான் புகைப்படம் எடுக்கவும். AI தானாகவே சரிபார்க்கும்.",
    "receive.take_photo": "புகைப்படம் எடு",
    "receive.upload_gallery": "கேலரியில் இருந்து பதிவேற்று",
    "receive.submit": "சரிபார்த்து சமர்ப்பிக்கவும்",
    "receive.retake": "மீண்டும் புகைப்படம் எடு",
    "receive.report_admin": "நிர்வாகிக்கு புகார் செய்",
    "receive.accept_sticker": "ஏற்று & QR ஸ்டிக்கர் உருவாக்கு",
    "receive.step_uploading": "பதிவேற்றுகிறது",
    "receive.step_reading": "பில் படிக்கிறது",
    "receive.step_checking": "சரிபார்க்கிறது",
    "receive.bill_denied": "பில் நிராகரிக்கப்பட்டது",
    "receive.denied_subtitle": "கடுமையான சரிபார்ப்பு நுழைவாயில் தடுத்துள்ளது. ஊழியர்கள் திருத்த முடியாது.",
    "receive.all_passed": "4 சரிபார்ப்புகளும் வெற்றி",
    "receive.queued_offline": "ஆஃப்லைன் வரிசையில் சேமிக்கப்பட்டது — Wi-Fi வந்ததும் தானாக அனுப்பப்படும்.",
    "checks.po_authorization": "PO & அங்கீகாரம்",
    "checks.math_tally": "கணக்கு & கையெழுத்து கூட்டுத்தொகை",
    "checks.tolerance": "அளவு சகிப்புத்தன்மை",
    "checks.location_transit": "இருப்பிடம் & போக்குவரத்து",
    "qc.title": "தரக் கட்டுப்பாடு (QC)",
    "qc.queue": "QC ஆய்வு வரிசை",
    "qc.approve": "லாட் ஒப்புதல்",
    "qc.partial": "பகுதி ஒப்புதல்",
    "qc.reject": "லாட் நிராகரிப்பு",
    "qc.grade_a": "A தரம் (மீ)",
    "qc.grade_b": "B தரம் (மீ)",
    "qc.grade_reject": "நிராகரிப்பு (மீ)",
    "qc.defects": "குறைபாடுகள்",
    "qc.capture_defect": "குறைபாடு புகைப்படம் எடு",
    "qc.sum_mismatch": "A + B + நிராகரிப்பு மீட்டர்கள் பெற்ற மீட்டருக்கு சமமாக இருக்க வேண்டும்.",
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const LANG_STORAGE_KEY = "ae_erp_lang_v1";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "ta") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === "en" ? "ta" : "en");

  const t = (key: TranslationKey): string => {
    return DICTIONARY[lang][key] ?? DICTIONARY.en[key] ?? key;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t }}>{children}</I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: "en",
      setLang: () => {},
      toggleLang: () => {},
      t: (key) => DICTIONARY.en[key] ?? key,
    };
  }
  return ctx;
}
