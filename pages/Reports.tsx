import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { storage } from '../services/storage';
import { useApp } from '../contexts/AppContext';
import { FileText, Download, Printer, Calendar, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
// @ts-ignore
import html2canvas from 'html2canvas-pro';
// @ts-ignore
import jsPDF from 'jspdf';

import { saveAndOpenPDF } from '../services/exportUtils';

const MotionDiv = motion.div as any;

export const Reports: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportData, setReportData] = useState<any>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const isRTL = i18n.language === 'ar';
  const currentLocale = i18n.language === 'ar' ? ar : enUS;

  const generateDailyReport = () => {
    const allSales = storage.getSales();
    const allExpenses = storage.getExpenses();
    const allPayments = storage.getDebtPayments();
    const allCustomers = storage.getCustomers();

    const targetDate = selectedDate;
    
    let daySales = allSales.filter(s => format(new Date(s.date), 'yyyy-MM-dd') === targetDate);
    const dayExpenses = allExpenses.filter(e => format(new Date(e.date), 'yyyy-MM-dd') === targetDate);
    let dayPayments = allPayments.filter(p => format(new Date(p.date), 'yyyy-MM-dd') === targetDate);

    // Map customer names
    daySales = daySales.map(s => ({
      ...s,
      customerName: s.customerId ? allCustomers.find(c => c.id === s.customerId)?.name || s.customerName || '' : s.customerName || ''
    }));

    dayPayments = dayPayments.map(p => ({
      ...p,
      customerName: allCustomers.find(c => c.id === p.customerId)?.name || 'Unknown'
    }));

    const totalSales = daySales.reduce((sum, s) => sum + s.total, 0);
    const totalCashSales = daySales.filter(s => s.paymentMethod === 'cash').reduce((sum, s) => sum + s.total, 0);
    const totalCardSales = daySales.filter(s => s.paymentMethod === 'card').reduce((sum, s) => sum + s.total, 0);
    
    // Calculate net credit sales for the day per customer
    const creditSalesByCustomer: { [key: string]: number } = {};
    daySales.filter(s => s.paymentMethod === 'credit').forEach(s => {
      if (!s.customerId) return;
      if (!creditSalesByCustomer[s.customerId]) creditSalesByCustomer[s.customerId] = 0;
      creditSalesByCustomer[s.customerId] += s.total;
    });

    // Deduct today's payments from today's credit sales to get NET debt
    dayPayments.forEach(p => {
      if (creditSalesByCustomer[p.customerId]) {
         creditSalesByCustomer[p.customerId] -= p.amount;
      }
    });

    const netCreditSalesToday = [];
    let netTotalCreditSales = 0;
    
    for (const customerId in creditSalesByCustomer) {
       const amount = creditSalesByCustomer[customerId];
       if (amount > 0) {
         netCreditSalesToday.push({
           id: Math.random().toString(),
           customerId,
           customerName: allCustomers.find(c => c.id === customerId)?.name || 'Unknown',
           total: amount
         });
         netTotalCreditSales += amount;
       }
    }

    const totalExpenses = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
    const totalDebtCollection = dayPayments.reduce((sum, p) => sum + p.amount, 0);

    const netRevenue = (totalCashSales + totalCardSales + totalDebtCollection) - totalExpenses;

    setReportData({
      date: targetDate,
      sales: daySales,
      netCreditSales: netCreditSalesToday,
      expenses: dayExpenses,
      payments: dayPayments,
      stats: {
        totalSales,
        totalCashSales,
        totalCardSales,
        totalCreditSales: netTotalCreditSales,
        totalExpenses,
        totalDebtCollection,
        netRevenue
      }
    });
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setIsExporting(true);

    const element = reportRef.current;
    const originalCssText = element.style.cssText;
    
    // Check if dark mode is active and temporarily disable it so the PDF looks like a clean document
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) document.documentElement.classList.remove('dark');

    try {
      // Temporarily set a fixed desktop width and move off-screen
      element.style.cssText = `
        position: absolute !important;
        top: -9999px !important;
        left: 0 !important;
        width: 1000px !important;
        max-width: none !important;
        background-color: white !important;
        color: black !important;
        padding: 40px !important;
        margin: 0 !important;
        border: none !important;
        box-shadow: none !important;
      `;

      const canvas = await html2canvas(element, { 
        scale: 2, 
        useCORS: true,
        windowWidth: 1000,
        backgroundColor: '#ffffff'
      });
      
      // Restore original styling immediately after capturing
      element.style.cssText = originalCssText;
      if (isDark) document.documentElement.classList.add('dark');

      const imgData = canvas.toDataURL('image/png');
      
      // Calculate width and height in mm (A4 width is 210mm)
      const pdfWidth = 210;
      const imgProps = new jsPDF().getImageProperties(imgData);
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      // Set the PDF page height dynamically to fit the entire content on one continuous page
      // This prevents text from being sliced and ensures nothing is cut off at the bottom
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [pdfWidth, Math.max(297, pdfHeight)]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      await saveAndOpenPDF(pdf, `Daily_Report_${selectedDate}.pdf`);

    } catch (e) {
      console.error('Error exporting PDF:', e);
      // Restore on error
      element.style.cssText = originalCssText;
      if (isDark) document.documentElement.classList.add('dark');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-3">
            <FileText className="text-blue-500" />
            {t('reports')}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">{t('generate_report_desc') || 'إدارة وتقارير المبيعات والمصاريف اليومية'}</p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <label className="text-xs font-bold text-slate-400 mb-1 uppercase">{t('report_date')}</label>
            <input 
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-100 dark:bg-slate-700 border-none rounded-xl px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 dark:text-white"
            />
          </div>
          <button 
            onClick={generateDailyReport}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-blue-200 dark:shadow-none flex items-center gap-2"
          >
            <TrendingUp size={20} />
            {t('generate_report')}
          </button>
        </div>
      </div>

      {reportData ? (
        <div className="space-y-6">
          <div id="report-actions" className="flex justify-end gap-3 no-print">
            <button 
              onClick={() => window.print()}
              className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold flex items-center gap-2 hover:bg-slate-300 transition-colors"
            >
              <Printer size={18} /> {t('print')}
            </button>
            <button 
              onClick={handleExportPDF}
              disabled={isExporting}
              className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200 dark:shadow-none disabled:opacity-50"
            >
              {isExporting ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Download size={18} />} 
              {isExporting ? t('loading') || '...' : t('export_report_pdf')}
            </button>
          </div>

          <div 
            ref={reportRef}
            className="bg-white dark:bg-slate-900 p-10 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 max-w-5xl mx-auto text-slate-800 dark:text-slate-200"
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            {/* Report Header */}
            <div className="flex justify-between items-start border-b-2 border-slate-100 dark:border-slate-800 pb-8 mb-8">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  {settings.storeLogo && <img src={settings.storeLogo} alt="Logo" className="w-12 h-12 object-contain" />}
                  <h2 className="text-3xl font-black uppercase text-blue-600">{settings.storeName}</h2>
                </div>
                <p className="text-slate-400 font-medium">{settings.printHeader}</p>
              </div>
              <div className="text-end space-y-1">
                <h3 className="text-2xl font-bold text-slate-800 dark:text-white">{t('daily_report')}</h3>
                <p className="text-slate-500 flex items-center justify-end gap-2">
                   <Calendar size={16} />
                   {format(new Date(selectedDate), 'EEEE, dd MMMM yyyy', { locale: currentLocale })}
                </p>
                <p className="text-xs text-slate-400">{t('printed_at')}: {format(new Date(), 'dd/MM/yyyy hh:mm a', { locale: currentLocale })}</p>
              </div>
            </div>

            {/* Financial Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
              <div className="p-6 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
                <p className="text-sm font-bold text-blue-500 uppercase mb-1">{t('gross_sales')}</p>
                <h4 className="text-2xl font-black text-blue-700 dark:text-blue-400">
                  {settings.currency} {reportData.stats.totalSales.toFixed(2)}
                </h4>
              </div>
              <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800">
                <p className="text-sm font-bold text-rose-500 uppercase mb-1">{t('expenses')}</p>
                <h4 className="text-2xl font-black text-rose-700 dark:text-rose-400">
                  {settings.currency} {reportData.stats.totalExpenses.toFixed(2)}
                </h4>
              </div>
              <div className="p-6 rounded-2xl bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800">
                <p className="text-sm font-bold text-orange-500 uppercase mb-1">{t('credit_sales')}</p>
                <h4 className="text-2xl font-black text-orange-700 dark:text-orange-400">
                  {settings.currency} {reportData.stats.totalCreditSales.toFixed(2)}
                </h4>
              </div>
              <div className={`p-6 rounded-2xl border ${reportData.stats.netRevenue >= 0 ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800'}`}>
                <p className={`text-sm font-bold uppercase mb-1 ${reportData.stats.netRevenue >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>{t('net_profit')}</p>
                <h4 className={`text-2xl font-black ${reportData.stats.netRevenue >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {settings.currency} {reportData.stats.netRevenue.toFixed(2)}
                </h4>
              </div>
            </div>

            {/* Detailed Tables */}
            <div className="space-y-10">
              {/* Sales Section */}
              <div>
                <h5 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <TrendingUp className="text-emerald-500" size={20} />
                  {t('sales_summary')}
                </h5>
                <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-start">
                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                      <tr>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('ticket_no')}</th>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('customer')}</th>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('payment_method')}</th>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-end">{t('total')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reportData.sales.map((sale: any) => (
                        <tr key={sale.id}>
                          <td className="p-3 text-sm font-mono text-start">#{sale.id.slice(-6)}</td>
                          <td className="p-3 text-sm text-start">{sale.customerName || t('walk_in_customer')}</td>
                          <td className="p-3 text-sm capitalize text-start">{t(sale.paymentMethod)}</td>
                          <td className="p-3 text-sm font-bold text-end">{settings.currency} {sale.total.toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 dark:bg-slate-800/30 font-bold">
                        <td colSpan={3} className="p-3 text-end">{t('total')}</td>
                        <td className="p-3 text-end text-emerald-600">{settings.currency} {reportData.stats.totalSales.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Credit Sales Section */}
              {reportData.netCreditSales && reportData.netCreditSales.length > 0 && (
                <div>
                  <h5 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <TrendingDown className="text-orange-500" size={20} />
                    {t('credit_sales')}
                  </h5>
                  <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-start">
                      <thead className="bg-slate-50 dark:bg-slate-800/50">
                        <tr>
                          <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('customer')}</th>
                          <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-end">{t('total')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {reportData.netCreditSales.map((sale: any) => (
                          <tr key={sale.id}>
                            <td className="p-3 text-sm text-start font-bold">{sale.customerName}</td>
                            <td className="p-3 text-sm font-bold text-end text-orange-600">{settings.currency} {sale.total.toFixed(2)}</td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50 dark:bg-slate-800/30 font-bold">
                          <td className="p-3 text-end">{t('total')}</td>
                          <td className="p-3 text-end text-orange-600">{settings.currency} {reportData.stats.totalCreditSales.toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Debt Collection Section */}
              {reportData.payments.length > 0 && (
                <div>
                  <h5 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <DollarSign className="text-blue-500" size={20} />
                    {t('debt_collections') || 'تحصيلات ديون'}
                  </h5>
                  <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-start">
                      <thead className="bg-slate-50 dark:bg-slate-800/50">
                        <tr>
                          <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('customer')}</th>
                          <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('date')}</th>
                          <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-end">{t('amount')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {reportData.payments.map((payment: any, idx: number) => (
                          <tr key={idx}>
                            <td className="p-3 text-sm text-start">{payment.customerName}</td>
                            <td className="p-3 text-sm text-start">
                              <div className="font-medium text-slate-700 dark:text-slate-200">{format(new Date(payment.date), 'dd/MM/yyyy')}</div>
                              <div className="text-[10px] text-slate-500 mt-0.5">{format(new Date(payment.date), 'EEEE, dd MMMM yyyy hh:mm a', { locale: currentLocale })}</div>
                            </td>
                            <td className="p-3 text-sm font-bold text-end text-blue-600">{settings.currency} {payment.amount.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Expenses Section */}
              <div>
                <h5 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <TrendingDown className="text-rose-500" size={20} />
                  {t('expenses_summary')}
                </h5>
                <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-start">
                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                      <tr>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('expense_description')}</th>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-start">{t('date')}</th>
                        <th className="p-3 text-sm font-bold border-b border-slate-200 dark:border-slate-800 text-end">{t('amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reportData.expenses.map((expense: any) => (
                        <tr key={expense.id}>
                          <td className="p-3 text-sm text-start">{expense.description}</td>
                          <td className="p-3 text-sm text-start">
                            <div className="font-medium text-slate-700 dark:text-slate-200">{format(new Date(expense.date), 'dd/MM/yyyy')}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">{format(new Date(expense.date), 'EEEE, dd MMMM yyyy hh:mm a', { locale: currentLocale })}</div>
                          </td>
                          <td className="p-3 text-sm font-bold text-end text-rose-600">{settings.currency} {expense.amount.toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 dark:bg-slate-800/30 font-bold">
                        <td colSpan={2} className="p-3 text-end">{t('total')}</td>
                        <td className="p-3 text-end text-rose-600">{settings.currency} {reportData.stats.totalExpenses.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Final Balance Status */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                <h5 className="text-xl font-black mb-6 text-center">{t('financial_status')}</h5>
                <div className="max-w-md mx-auto space-y-4">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                    <span className="font-bold">{t('total_revenue')} ({t('cash')} + {t('card')} + {t('debt_collections')})</span>
                    <span className="font-mono font-bold text-emerald-600">
                      {settings.currency} {(reportData.stats.totalCashSales + reportData.stats.totalCardSales + reportData.stats.totalDebtCollection).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                    <span className="font-bold">{t('credit_sales')}</span>
                    <span className="font-mono font-bold text-orange-600">
                      {settings.currency} {reportData.stats.totalCreditSales.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 pb-4 border-b border-slate-200 dark:border-slate-700">
                    <span className="font-bold">{t('total_expenses')}</span>
                    <span className="font-mono font-bold text-rose-600">
                      -{settings.currency} {reportData.stats.totalExpenses.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <span className="text-2xl font-black uppercase text-slate-800 dark:text-white">{t('net_profit')}</span>
                    <span className={`text-3xl font-black font-mono ${reportData.stats.netRevenue >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {settings.currency} {reportData.stats.netRevenue.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Signature Section */}
              <div className="flex justify-center items-center pt-12 mt-12 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-xl font-bold text-slate-800 dark:text-white">
                  {i18n.language === 'ar' ? 'اعداد : جرجس رضا' : 'Prepared By: Gerges Reda'}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-96 flex flex-col items-center justify-center bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-400">
           <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-slate-700/50 flex items-center justify-center mb-4">
              <FileText size={32} />
           </div>
           <p className="font-bold text-lg">{i18n.language === 'ar' ? 'اختر التاريخ ثم اضغط على إنشاء التقرير' : 'Select a date and click Generate Report'}</p>
        </div>
      )}
    </div>
  );
};
