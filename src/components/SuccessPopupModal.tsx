"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export type SuccessPopupDetail = {
  label: string;
  value: string;
  highlight?: boolean;
};

export type SuccessPopupData = {
  title: string;
  subtitle?: string;
  details: SuccessPopupDetail[];
  buttonLabel?: string;
};

interface SuccessPopupModalProps {
  data: SuccessPopupData | null;
  onClose: () => void;
}

/**
 * Reusable confirmation popup displayed after form submissions across modules,
 * featuring an animated circular checkmark and contextual entry details.
 */
export default function SuccessPopupModal({ data, onClose }: SuccessPopupModalProps) {
  useEffect(() => {
    if (!data) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-stone-900/55 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-popup-title"
    >
      <div
        className="success-pop-card relative bg-white rounded-3xl shadow-2xl border border-stone-200 max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 pt-8 pb-6 text-center">
          {/* Animated round checkmark */}
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center mb-5">
            <span className="success-halo absolute inset-0 rounded-full bg-emerald-400/25" />
            <div className="success-circle-badge relative w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center shadow-inner">
              <svg
                className="w-16 h-16"
                viewBox="0 0 52 52"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle
                  className="success-circle-stroke"
                  cx="26"
                  cy="26"
                  r="24"
                  stroke="#10B981"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  className="success-check-stroke"
                  d="M15 27.2L22.2 34.4L37.5 18.5"
                  stroke="#059669"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <h3
            id="success-popup-title"
            className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight"
          >
            {data.title}
          </h3>

          {data.subtitle && (
            <p className="mt-1.5 text-sm text-stone-500">
              {data.subtitle}
            </p>
          )}

          {data.details.length > 0 && (
            <div className="mt-5 bg-stone-50 rounded-2xl border border-stone-200/80 divide-y divide-stone-200/70 text-left overflow-hidden">
              {data.details.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                >
                  <span className="text-stone-500 font-medium">{item.label}</span>
                  <span
                    className={`font-bold text-right truncate max-w-[60%] ${
                      item.highlight ? "text-emerald-700 font-mono" : "text-stone-900"
                    }`}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full py-3 px-6 text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-md hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-emerald-200 active:scale-[0.99]"
          >
            {data.buttonLabel || "Done"}
          </button>
        </div>
      </div>
    </div>
  );
}
