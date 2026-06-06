import React, { useState, useRef } from "react";
import { useApp } from "../contexts/AppContext";
import { useTranslation } from "react-i18next";
import { Save, Upload, X, Download, FileUp } from "lucide-react";
import { storage } from "../services/storage";
import { saveAndOpenDataFile } from "../services/exportUtils";

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings } = useApp();
  const { t } = useTranslation();
  const [formData, setFormData] = useState(settings);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showConfirmation, setShowConfirmation] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "taxRate" ? parseFloat(value) : value,
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev) => ({
          ...prev,
          storeLogo: reader.result as string,
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    updateSettings(formData);
    setShowConfirmation(t("settings_saved") || "تم حفظ الإعدادات بنجاح!");
    setTimeout(() => setShowConfirmation(""), 3000);
  };

  const handleExportBackup = async () => {
    const data = storage.exportBackup();
    const suggestedName = `GlassPOS_Backup_${new Date().toISOString().split("T")[0]}.json`;

    await saveAndOpenDataFile(data, suggestedName, "application/json");

    setShowConfirmation(
      t("backup_exported") || "تم تصدير النسخة الاحتياطية بنجاح!",
    );
    setTimeout(() => setShowConfirmation(""), 3000);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      window.confirm(
        t("import_warning") ||
          "تحذير: سيتم استبدال جميع البيانات الحالية بالبيانات المستوردة. هل أنت متأكد؟",
      )
    ) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          const success = storage.importBackup(content);
          if (success) {
            alert(
              t("import_success") ||
                "تم استيراد البيانات بنجاح! سيتم إعادة تحميل التطبيق.",
            );
            window.location.reload();
          } else {
            alert(
              t("import_error") ||
                "حدث خطأ أثناء استيراد البيانات. تأكد من صحة الملف.",
            );
          }
        }
      };
      reader.readAsText(file);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-700 mb-8">
        {t("store_settings")}
      </h2>

      <div className="glass-panel p-8 rounded-3xl space-y-6">
        <div className="grid grid-cols-1 gap-6">
          {/* Store Logo */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-2">
              {t("store_logo")}
            </label>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-xl bg-slate-200 overflow-hidden flex items-center justify-center border-2 border-white shadow-inner">
                {formData.storeLogo ? (
                  <img
                    src={formData.storeLogo || undefined}
                    alt="Logo"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">
                    {t("no_image")}
                  </span>
                )}
              </div>
              <label className="px-4 py-2 bg-white text-slate-600 rounded-xl shadow-sm cursor-pointer hover:bg-slate-50 transition-colors flex items-center gap-2">
                <Upload size={16} />
                {t("upload_logo")}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
              {formData.storeLogo && (
                <button
                  onClick={() =>
                    setFormData((prev) => ({ ...prev, storeLogo: "" }))
                  }
                  className="p-2 text-red-500 hover:bg-red-50 rounded-full"
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-600 mb-2">
              {t("store_name")}
            </label>
            <input
              type="text"
              name="storeName"
              value={formData.storeName}
              onChange={handleChange}
              className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("currency")}
              </label>
              <input
                type="text"
                name="currency"
                value={formData.currency}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("receipt_format")}
              </label>
              <select
                name="receiptFormat"
                value={formData.receiptFormat || "thermal"}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              >
                <option value="thermal">{t("format_thermal")}</option>
                <option value="a4">{t("format_a4")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("language")}
              </label>
              <select
                name="language"
                value={formData.language}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              >
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("theme")}
              </label>
              <select
                name="theme"
                value={formData.theme || "light"}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              >
                <option value="light">{t("mode_light")}</option>
                <option value="dark">{t("mode_dark")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("header_message")}
              </label>
              <input
                type="text"
                name="printHeader"
                value={formData.printHeader || ""}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                {t("footer_message")}
              </label>
              <input
                type="text"
                name="printFooter"
                value={formData.printFooter || ""}
                onChange={handleChange}
                className="w-full p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-6 flex justify-end items-center gap-4">
          {showConfirmation && (
            <span className="text-green-500 font-medium animate-pulse">
              {showConfirmation}
            </span>
          )}
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-8 py-3 rounded-xl bg-blue-500 text-white font-semibold shadow-[4px_4px_10px_rgba(59,130,246,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)] hover:bg-blue-600 active:scale-95 transition-all"
          >
            <Save size={18} />
            {t("save")}
          </button>
        </div>
      </div>

      {/* Backup and Restore Section */}
      <div className="glass-panel p-8 rounded-3xl mt-8 space-y-6">
        <h3 className="text-xl font-bold text-slate-700">
          {t("backup_restore") || "النسخ الاحتياطي والاستعادة"}
        </h3>
        <p className="text-sm text-slate-500">
          {t("backup_desc") ||
            "أخذ نسخة من المنتجات والمبيعات والإعدادات لاستعادتها على جهاز آخر."}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 pt-2">
          <button
            onClick={handleExportBackup}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-white text-slate-700 font-semibold shadow-sm hover:text-blue-600 hover:bg-blue-50 transition-all border border-slate-200"
          >
            <Download size={20} />
            {t("export_backup") || "نسخ احتياطي للبيانات"}
          </button>

          <label className="flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-white text-slate-700 font-semibold shadow-sm hover:text-green-600 hover:bg-green-50 transition-all border border-slate-200 cursor-pointer">
            <FileUp size={20} />
            {t("import_backup") || "استيراد البيانات"}
            <input
              type="file"
              accept=".json"
              className="hidden"
              ref={fileInputRef}
              onChange={handleImportBackup}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
