
import React, { useState, useEffect, useRef } from 'react';
import { Sale } from '../types';
import { storage } from '../services/storage';
import { useTranslation } from 'react-i18next';
import { Search, Eye, X, Calendar, User, CreditCard, DollarSign, Printer, FileText, FileSpreadsheet } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { Receipt } from '../components/Receipt';
// @ts-ignore
import * as XLSX from 'xlsx';
// @ts-ignore
import html2canvas from 'html2canvas-pro';
// @ts-ignore
import jsPDF from 'jspdf';
import { saveAndOpenPDF } from '../services/exportUtils';

const MotionDiv = motion.div as any;

export const SalesHistory: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [sales, setSales] = useState<Sale[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const allSales = storage.getSales().sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    setSales(allSales);
  }, []);

  const isSearching = searchTerm.trim().length > 0;

  const filteredSales = sales.filter(sale => {
    const matchesSearch = sale.id.includes(searchTerm) || 
      (sale.customerName && sale.customerName.toLowerCase().includes(searchTerm.toLowerCase()));
    
    if (selectedDate && !isSearching) {
      const saleDate = new Date(sale.date).toISOString().split('T')[0];
      return matchesSearch && saleDate === selectedDate;
    }
    
    return matchesSearch;
  });

  const groupedSales = sales.reduce((acc, sale) => {
    const dateStr = new Date(sale.date).toISOString().split('T')[0];
    if (!acc[dateStr]) {
      acc[dateStr] = [];
    }
    acc[dateStr].push(sale);
    return acc;
  }, {} as Record<string, Sale[]>);

  const todayStr = new Date().toISOString().split('T')[0];
  const currentYear = todayStr.split('-')[0];
  const currentMonth = todayStr.split('-')[1];

  const folderDates = Object.keys(groupedSales)
    .filter(date => date !== todayStr) 
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    
  const currentMonthDays: string[] = [];
  const currentYearMonths: string[] = [];
  const hierarchicalFolders: Record<string, Record<string, string[]>> = {};

  folderDates.forEach(date => {
      const [year, month, day] = date.split('-');
      
      // Always build full hierarchy for all dates
      if (!hierarchicalFolders[year]) hierarchicalFolders[year] = {};
      if (!hierarchicalFolders[year][month]) hierarchicalFolders[year][month] = [];
      hierarchicalFolders[year][month].push(date);

      // Keep quick access arrays for recent views
      if (year === currentYear) {
          if (month === currentMonth) {
              currentMonthDays.push(date);
          } else {
              if (!currentYearMonths.includes(month)) currentYearMonths.push(month);
          }
      }
  });

  // Use all years, including current year, for the hierarchical view
  const previousYears = Object.keys(hierarchicalFolders).sort((a,b) => b.localeCompare(a));


  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const showFolders = !selectedDate && !isSearching;
  const todaySales = groupedSales[todayStr] || [];

  const formatDate = (isoString: string) => {
    const locale = i18n.language === 'ar' ? 'ar-EG' : 'en-US';
    return new Date(isoString).toLocaleString(locale);
  };

  const handlePrint = () => {
      window.print();
  };

  const handlePDF = async () => {
    if (!receiptRef.current) return;

    const printEl = receiptRef.current;
    const originalStyle = printEl.style.display;
    const originalWidth = printEl.style.width;

    printEl.style.display = 'block'; 
    printEl.style.backgroundColor = 'white';
    printEl.style.position = 'absolute';
    printEl.style.top = '-9999px';
    printEl.style.left = '0';
    printEl.style.width = settings.receiptFormat === 'a4' ? '800px' : '350px';

    try {
        const canvas = await html2canvas(printEl, { scale: 3, useCORS: true });
        const imgData = canvas.toDataURL('image/png');

        const pdfWidth = settings.receiptFormat === 'a4' ? 210 : 80;
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: settings.receiptFormat === 'a4' ? 'a4' : [80, Math.max(100, pdfHeight)]
        });

        const actualPdfWidth = pdf.internal.pageSize.getWidth();
        pdf.addImage(imgData, 'PNG', 0, 0, actualPdfWidth, pdfHeight);
        await saveAndOpenPDF(pdf, `Invoice_${selectedSale?.id}.pdf`);
    } catch (err) {
        console.error("PDF Export failed", err);
    } finally {
        printEl.style.display = originalStyle;
        printEl.style.width = originalWidth;
        printEl.style.position = '';
        printEl.style.top = '';
        printEl.style.left = '';
    }
  };

  const handleExcel = () => {
      if(!selectedSale) return;
      
      const data: any[] = selectedSale.items.map(item => ({
          "الصنف": item.name + (item.isReturned ? ' (مرتجع)' : ''),
          "الكمية": item.quantity,
          "السعر": item.price,
          "الإجمالي": item.isReturned ? 0 : (item.price * item.quantity)
      }));
      
      data.push({ "الصنف": "", "الكمية": "", "السعر": "", "الإجمالي": "" });
      data.push({ "الصنف": "العميل", "الكمية": selectedSale.customerName || "عام", "السعر": "", "الإجمالي": "" });
      data.push({ "الصنف": "التاريخ", "الكمية": new Date(selectedSale.date).toLocaleDateString('ar-EG'), "السعر": "", "الإجمالي": "" });
      if (selectedSale.discount > 0) {
        data.push({ "الصنف": "الخصم", "الكمية": "", "السعر": "", "الإجمالي": selectedSale.discount });
      }
      data.push({ "الصنف": "المجموع الكلي", "الكمية": "", "السعر": "", "الإجمالي": selectedSale.total });

      const worksheet = XLSX.utils.json_to_sheet(data);
      if(!worksheet['!views']) worksheet['!views'] = [];
      worksheet['!views'].push({ rightToLeft: true });
      
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "فاتورة");
      XLSX.writeFile(workbook, `Invoice_${selectedSale.id}.xlsx`);
  };

  return (
    <>
      <div className="h-full flex flex-col no-print">
        <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-700 dark:text-slate-100">{t('sales_history')}</h2>
        
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder={t('search_invoice')}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-inner focus:outline-none w-64 dark:shadow-none dark:text-white"
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-2xl shadow-inner bg-[#e0e5ec]/50 dark:bg-slate-900/50 p-1">
        {showFolders ? (
          <div className="flex flex-col h-full">
            {/* Today's Sales Section */}
            <div className="p-4">
              <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                <Calendar size={20} className="text-blue-500" />
                {t('daily_sales')}
              </h3>
              {todaySales.length > 0 ? (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-start border-collapse" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
                    <thead className="bg-white/40 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('ticket_no')}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('customer')}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('items_count')}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('total')}</th>
                        <th className={`p-3 font-semibold text-slate-600 dark:text-slate-200 text-start`}>{t('actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700 bg-white/20 dark:bg-slate-800/20 text-start">
                      {todaySales.map(sale => (
                        <tr key={sale.id} className="hover:bg-white/40 dark:hover:bg-white/5 transition-colors">
                          <td className="p-3 font-bold text-slate-700 dark:text-slate-100 text-start">#{sale.id.slice(-6)}</td>
                          <td className="p-3 text-slate-600 dark:text-slate-300 text-start">
                              <div className="flex items-center gap-2">
                                  <User size={14} />
                                  {sale.customerName || t('walk_in_customer')}
                              </div>
                          </td>
                          <td className="p-3 text-slate-500 dark:text-slate-400 text-start">{sale.items.reduce((acc, item) => acc + item.quantity, 0)}</td>
                          <td className="p-3 text-emerald-600 dark:text-emerald-400 font-bold text-start">{settings.currency} {sale.total.toFixed(2)}</td>
                          <td className="p-3 text-end">
                            <div className="flex justify-end">
                              <button 
                                onClick={() => setSelectedSale(sale)}
                                className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                                title={t('view_details')}
                              >
                                <Eye size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-slate-500 py-6 bg-white/20 dark:bg-slate-800/20 rounded-xl">
                  {t('no_transactions_today') || 'لا توجد مبيعات هذا اليوم'}
                </div>
              )}
            </div>

            {currentMonthDays.length > 0 && !selectedYear && !selectedMonth && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-700 mt-2">
                <div className="flex items-center gap-4 mb-4">
                  <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                    <Calendar size={20} className="text-blue-500" />
                    {t('previous_days')} - {new Date(parseInt(currentYear), parseInt(currentMonth) - 1, 1).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {currentMonthDays.map(date => {
                    const daySales = groupedSales[date];
                    const totalAmount = daySales.reduce((sum, s) => sum + s.total, 0);
                    return (
                      <MotionDiv
                        key={date}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedDate(date)}
                        className="glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 hover:border-blue-300/50 transition-colors bg-white/50 dark:bg-slate-800/50 shadow-sm"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-1 shadow-inner">
                          <Calendar size={24} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                          {new Date(date).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short' })}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {daySales.length} {t('transactions')}
                        </div>
                        <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          {settings.currency} {totalAmount.toFixed(2)}
                        </div>
                      </MotionDiv>
                    );
                  })}
                </div>
              </div>
            )}

            {currentYearMonths.length > 0 && !selectedYear && !selectedMonth && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-700 mt-2">
                <div className="flex items-center gap-4 mb-4">
                  <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                    <FileText size={20} className="text-blue-500" />
                    {t('previous_months')} - {currentYear}
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {currentYearMonths.sort((a, b) => b.localeCompare(a)).map(month => {
                    const daysInMonth = hierarchicalFolders[currentYear][month];
                    const totalSalesCount = daysInMonth.reduce((sum, d) => sum + (groupedSales[d]?.length || 0), 0);
                    const totalAmount = daysInMonth.reduce((sum, d) => sum + (groupedSales[d]?.reduce((sub, s) => sub + s.total, 0) || 0), 0);

                    return (
                      <MotionDiv
                        key={month}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setSelectedYear(currentYear);
                          setSelectedMonth(month);
                        }}
                        className="glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 hover:border-blue-300/50 transition-colors bg-white/50 dark:bg-slate-800/50 shadow-sm"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-1 shadow-inner">
                          <FileText size={24} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                          {new Date(parseInt(currentYear), parseInt(month) - 1, 1).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {totalSalesCount} {t('transactions')}
                        </div>
                        <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          {settings.currency} {totalAmount.toFixed(2)}
                        </div>
                      </MotionDiv>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Hierarchical Navigation */}
            {(previousYears.length > 0 || selectedYear || selectedMonth) && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-700 mt-2">
                <div className="flex items-center gap-4 mb-4">
                  {(selectedYear || selectedMonth) && (
                    <button 
                      onClick={() => {
                        if (selectedMonth) setSelectedMonth(null);
                        else setSelectedYear(null);
                      }}
                      className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors flex items-center justify-center bg-slate-100 dark:bg-slate-800"
                    >
                      <X size={20} />
                    </button>
                  )}
                  <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                    <FileText size={20} className="text-slate-500" />
                    {selectedMonth 
                      ? t('previous_days') 
                      : selectedYear 
                        ? t('previous_months') 
                        : t('previous_years')
                    }
                    {selectedYear && !selectedMonth && ` - ${selectedYear}`}
                    {selectedMonth && ` - ${new Date(parseInt(selectedYear as string), parseInt(selectedMonth) - 1, 1).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}`}
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {/* Years View */}
                  {!selectedYear && previousYears.map(year => {
                    const daysInYear = Object.values(hierarchicalFolders[year]).flat();
                    const totalSalesCount = daysInYear.reduce((sum, d) => sum + (groupedSales[d]?.length || 0), 0);
                    const totalAmount = daysInYear.reduce((sum, d) => sum + (groupedSales[d]?.reduce((sub, s) => sub + s.total, 0) || 0), 0);

                    return (
                      <MotionDiv
                        key={year}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedYear(year)}
                        className="glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 hover:border-blue-300/50 transition-colors bg-white/50 dark:bg-slate-800/50 shadow-sm"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-1 shadow-inner">
                          <FileText size={24} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                           {year}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {totalSalesCount} {t('transactions')}
                        </div>
                        <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          {settings.currency} {totalAmount.toFixed(2)}
                        </div>
                      </MotionDiv>
                    );
                  })}

                  {/* Months View */}
                  {selectedYear && !selectedMonth && Object.keys(hierarchicalFolders[selectedYear]).sort((a,b) => b.localeCompare(a)).map(month => {
                    const daysInMonth = hierarchicalFolders[selectedYear][month];
                    const totalSalesCount = daysInMonth.reduce((sum, d) => sum + (groupedSales[d]?.length || 0), 0);
                    const totalAmount = daysInMonth.reduce((sum, d) => sum + (groupedSales[d]?.reduce((sub, s) => sub + s.total, 0) || 0), 0);

                    return (
                      <MotionDiv
                        key={month}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedMonth(month)}
                        className="glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 hover:border-blue-300/50 transition-colors bg-white/50 dark:bg-slate-800/50 shadow-sm"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-1 shadow-inner">
                          <FileText size={24} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                          {new Date(parseInt(selectedYear as string), parseInt(month) - 1, 1).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {totalSalesCount} {t('transactions')}
                        </div>
                        <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          {settings.currency} {totalAmount.toFixed(2)}
                        </div>
                      </MotionDiv>
                    );
                  })}

                  {/* Days View */}
                  {selectedYear && selectedMonth && hierarchicalFolders[selectedYear][selectedMonth].map(date => {
                    const daySales = groupedSales[date];
                    const totalAmount = daySales.reduce((sum, s) => sum + s.total, 0);
                    return (
                      <MotionDiv
                        key={date}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedDate(date)}
                        className="glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 hover:border-blue-300/50 transition-colors bg-white/50 dark:bg-slate-800/50 shadow-sm"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-1 shadow-inner">
                          <Calendar size={24} />
                        </div>
                        <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                          {new Date(date).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short' })}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {daySales.length} {t('transactions')}
                        </div>
                        <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          {settings.currency} {totalAmount.toFixed(2)}
                        </div>
                      </MotionDiv>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="h-full flex flex-col">
            {selectedDate && !isSearching && (
              <div className="p-4 border-b border-white/50 dark:border-slate-700 flex items-center gap-4 bg-white/40 dark:bg-slate-800/40 sticky top-0 z-20 backdrop-blur-sm">
                <button 
                  onClick={() => setSelectedDate(null)}
                  className="p-2 rounded-lg hover:bg-white/60 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                  title={t('back_to_folders')}
                >
                  <X size={20} />
                </button>
                <div>
                  <h3 className="font-bold text-slate-700 dark:text-slate-200">
                    {new Date(selectedDate).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </h3>
                  <p className="text-sm text-slate-500">{filteredSales.length} {t('transactions')}</p>
                </div>
              </div>
            )}
            <table className="w-full text-start border-collapse" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
              <thead className="bg-white/40 dark:bg-slate-800/40 sticky top-0 backdrop-blur-sm z-10 border-b border-white/50 dark:border-slate-700">
                <tr>
                  <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('date')}</th>
                  <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('ticket_no')}</th>
                  <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('customer')}</th>
                  <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('items_count')}</th>
                  <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('total')}</th>
                  <th className={`p-4 font-semibold text-slate-600 dark:text-slate-200 text-end`}>{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700">
                {filteredSales.map(sale => (
                  <tr key={sale.id} className="hover:bg-white/30 dark:hover:bg-white/5 transition-colors">
                    <td className="p-4 text-slate-500 dark:text-slate-400 text-sm font-mono text-start">
                        <div className="flex items-center justify-start gap-2">
                            <Calendar size={14} />
                            {formatDate(sale.date)}
                        </div>
                    </td>
                    <td className="p-4 font-bold text-slate-700 dark:text-slate-100 text-start">#{sale.id.slice(-6)}</td>
                    <td className="p-4 text-slate-600 dark:text-slate-300 text-start">
                        <div className="flex items-center justify-start gap-2">
                            <User size={14} />
                            {sale.customerName || t('walk_in_customer')}
                        </div>
                    </td>
                    <td className="p-4 text-slate-500 dark:text-slate-400 text-start">{sale.items.reduce((acc, item) => acc + item.quantity, 0)}</td>
                    <td className="p-4 text-emerald-600 dark:text-emerald-400 font-bold text-start">{settings.currency} {sale.total.toFixed(2)}</td>
                    <td className="p-4 text-end">
                      <div className="flex items-center justify-end">
                        <button 
                          onClick={() => setSelectedSale(sale)}
                          className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                          title={t('view_details')}
                        >
                          <Eye size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSales.length === 0 && (
                    <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400 dark:text-slate-500">لا توجد مبيعات هذا اليوم</td>
                    </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <MotionDiv 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-panel p-0 rounded-2xl w-full max-w-2xl m-4 overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="p-6 border-b border-white/50 dark:border-slate-700 flex justify-between items-center bg-white/30 dark:bg-slate-800/30">
              <h3 className="text-xl font-bold text-slate-700 dark:text-white">{t('sale_details')} #{selectedSale.id.slice(-6)}</h3>
              <div className="flex gap-2">
                  <button onClick={handlePrint} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 rounded-lg flex items-center gap-1 text-sm bg-white/50 dark:bg-slate-700/50" title="Print">
                      <Printer size={16} /> Print
                  </button>
                  <button onClick={handlePDF} className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg flex items-center gap-1 text-sm bg-white/50 dark:bg-slate-700/50" title="PDF">
                      <FileText size={16} /> PDF
                  </button>
                  <button onClick={handleExcel} className="p-2 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center gap-1 text-sm bg-white/50 dark:bg-slate-700/50" title="Excel">
                      <FileSpreadsheet size={16} /> Excel
                  </button>
                  <button onClick={() => setSelectedSale(null)} className="p-2 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-500 rounded-full ml-2">
                    <X size={20} />
                  </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto">
                <div className="grid grid-cols-2 gap-6 mb-6">
                    <div className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 space-y-2">
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2"><Calendar size={14}/> {t('date')}</div>
                        <div className="font-medium text-slate-700 dark:text-slate-100">{formatDate(selectedSale.date)}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 space-y-2">
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2"><User size={14}/> {t('customer')}</div>
                        <div className="font-medium text-slate-700 dark:text-slate-100">{selectedSale.customerName || t('walk_in_customer')}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 space-y-2">
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2"><CreditCard size={14}/> {t('payment_method')}</div>
                        <div className="font-medium text-slate-700 dark:text-slate-100 capitalize">{t(selectedSale.paymentMethod)}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 space-y-2">
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2"><DollarSign size={14}/> {t('total')}</div>
                        <div className="font-bold text-emerald-600 dark:text-emerald-400 text-lg">{settings.currency} {selectedSale.total.toFixed(2)}</div>
                    </div>
                </div>

                <div className="bg-white/40 dark:bg-slate-800/40 rounded-xl overflow-hidden">
                    <table className="w-full text-start" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
                        <thead className="bg-slate-50/50 dark:bg-slate-900/50">
                            <tr>
                                <th className="p-3 font-medium text-slate-600 dark:text-slate-300 w-[40%] text-start">{t('item')}</th>
                                <th className="p-3 font-medium text-slate-600 dark:text-slate-300 text-center w-[20%]">{t('qty')}</th>
                                <th className="p-3 font-medium text-slate-600 dark:text-slate-300 w-[20%] text-end">{t('price')}</th>
                                <th className="p-3 font-medium text-slate-600 dark:text-slate-300 w-[20%] text-end">{t('total')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700">
                            {selectedSale.items.map((item, idx) => (
                                <tr key={idx} className={item.isReturned ? 'bg-red-50/50 dark:bg-red-900/10' : ''}>
                                    <td className={`p-3 text-slate-700 dark:text-slate-200 text-start ${item.isReturned ? 'line-through text-red-500/70 dark:text-red-400/70' : ''}`}>{item.name}</td>
                                    <td className={`p-3 text-slate-700 dark:text-slate-200 text-center ${item.isReturned ? 'line-through text-red-500/70 dark:text-red-400/70' : ''}`}>{item.quantity}</td>
                                    <td className={`p-3 text-slate-700 dark:text-slate-200 text-end ${item.isReturned ? 'line-through text-red-500/70 dark:text-red-400/70' : ''}`}>{item.price.toFixed(2)}</td>
                                    <td className={`p-3 text-slate-700 dark:text-slate-200 font-medium text-end ${item.isReturned ? 'line-through text-red-500/70 dark:text-red-400/70' : ''}`}>{(item.price * item.quantity).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                
                <div className="mt-6 flex justify-end">
                    <div className="w-48 space-y-2">
                        <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-300 dark:border-slate-700">
                            <span>{t('subtotal')}</span>
                            <span>{settings.currency} {selectedSale.subtotal.toFixed(2)}</span>
                        </div>
                        {selectedSale.discount > 0 && (
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>{t('discount')}</span>
                                <span>- {settings.currency} {selectedSale.discount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between font-bold text-slate-800 dark:text-white pt-2 border-t border-slate-300 dark:border-slate-700">
                            <span>{t('total')}</span>
                            <span>{settings.currency} {selectedSale.total.toFixed(2)}</span>
                        </div>
                    </div>
                </div>
            </div>
          </MotionDiv>
        </div>
      )}
      </div>

      {/* Hidden Print Template for selectedSale */}
      <div className="hidden print-only" ref={receiptRef}>
        {selectedSale && <Receipt sale={selectedSale} settings={settings} />}
      </div>
    </>
  );
};
