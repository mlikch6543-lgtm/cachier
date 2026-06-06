import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2, Edit, Calendar, Receipt, Search, X, FileText, ChevronRight, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { storage } from "../services/storage";
import { useApp } from "../contexts/AppContext";
import { Expense } from "../types";
import { format, parseISO } from "date-fns";
import { ar, enUS } from "date-fns/locale";

const MotionDiv = motion.div as any;

const Expenses: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [idToDelete, setIdToDelete] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    description: "",
    amount: 0,
    date: format(new Date(), "yyyy-MM-dd"),
  });

  const currentLocale = i18n.language === "ar" ? ar : enUS;

  useEffect(() => {
    loadExpenses();
  }, []);

  const loadExpenses = () => {
    const allExpenses = storage.getExpenses();
    setExpenses(allExpenses.sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    ));
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description || formData.amount <= 0) return;

    const isTodayExpense = formData.date === format(new Date(), "yyyy-MM-dd");
    let finalDateIso = new Date().toISOString();
    
    if (!isTodayExpense) {
      const [year, month, day] = formData.date.split("-").map(Number);
      finalDateIso = new Date(year, month - 1, day, 12, 0, 0).toISOString();
    }

    if (editingExpense) {
      storage.updateExpense({
        ...editingExpense,
        description: formData.description,
        amount: formData.amount,
        date: finalDateIso,
      });
    } else {
      storage.addExpense({
        id: "", 
        description: formData.description,
        amount: formData.amount,
        date: finalDateIso,
      });
    }

    setIsModalOpen(false);
    setEditingExpense(null);
    setFormData({
      description: "",
      amount: 0,
      date: format(new Date(), "yyyy-MM-dd"),
    });
    loadExpenses();
  };

  const handleEditClick = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      description: expense.description,
      amount: expense.amount,
      date: format(new Date(expense.date), "yyyy-MM-dd"),
    });
    setIsModalOpen(true);
  };

  const handleAddClick = () => {
    setEditingExpense(null);
    setFormData({
      description: "",
      amount: 0,
      date: format(new Date(), "yyyy-MM-dd"),
    });
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setIdToDelete(id);
    setIsDeleteConfirmOpen(true);
  };

  const confirmDeleteAction = () => {
    if (idToDelete) {
      storage.deleteExpense(idToDelete);
      setIdToDelete(null);
      setIsDeleteConfirmOpen(false);
      loadExpenses();
    }
  };

  const isSearching = searchTerm.trim().length > 0;
  const filteredExpenses = expenses.filter(exp => {
    const matchesSearch = exp.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (selectedDate && !isSearching) {
      const expDate = new Date(exp.date).toISOString().split('T')[0];
      return matchesSearch && expDate === selectedDate;
    }
    
    return matchesSearch;
  });

  const groupedExpenses = expenses.reduce((acc, exp) => {
    const dateStr = new Date(exp.date).toISOString().split('T')[0];
    if (!acc[dateStr]) {
      acc[dateStr] = [];
    }
    acc[dateStr].push(exp);
    return acc;
  }, {} as Record<string, Expense[]>);

  const todayStr = new Date().toISOString().split('T')[0];
  const currentYear = todayStr.split('-')[0];
  const currentMonth = todayStr.split('-')[1];

  const folderDates = Object.keys(groupedExpenses)
    .filter(date => date !== todayStr) 
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    
  const currentMonthDays: string[] = [];
  const currentYearMonths: string[] = [];
  const hierarchicalFolders: Record<string, Record<string, string[]>> = {};

  folderDates.forEach(date => {
      const [year, month] = date.split('-');
      
      if (!hierarchicalFolders[year]) hierarchicalFolders[year] = {};
      if (!hierarchicalFolders[year][month]) hierarchicalFolders[year][month] = [];
      hierarchicalFolders[year][month].push(date);

      if (year === currentYear) {
          if (month === currentMonth) {
              currentMonthDays.push(date);
          } else {
              if (!currentYearMonths.includes(month)) currentYearMonths.push(month);
          }
      }
  });

  const previousYears = Object.keys(hierarchicalFolders).sort((a,b) => b.localeCompare(a));
  
  const showFolders = !selectedDate && !isSearching;
  const todayExpenses = groupedExpenses[todayStr] || [];

  return (
    <div className="h-full flex flex-col p-4 md:p-6 space-y-6 overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-8 h-8 text-blue-600" />
            {t("expenses")}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t("total_expenses")}: {expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString()} {settings.currency}
          </p>
        </div>
        <button
          onClick={handleAddClick}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-xl transition-colors shadow-lg shadow-blue-200 dark:shadow-none font-medium"
        >
          <Plus className="w-5 h-5" />
          {t("add_expense")}
        </button>
      </div>

      <div className="relative shrink-0">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder={t("search_expenses") || t("search_product")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pr-10 pl-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all dark:text-white shadow-sm"
        />
      </div>

      <div className="flex-1 overflow-auto rounded-2xl shadow-inner bg-gray-50/50 dark:bg-gray-900/50 p-1 border border-gray-100 dark:border-gray-800">
        {showFolders ? (
          <div className="flex flex-col h-full">
            {/* Today's Expenses Section */}
            <div className="p-4">
              <h3 className="text-lg font-bold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                <Calendar size={20} className="text-blue-500" />
                {t('daily_expenses') || "مصاريف اليوم"}
              </h3>
              {todayExpenses.length > 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
                  <table className="w-full border-collapse">
                    <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                      <tr className="text-start">
                        <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-start">{t("expense_description")}</th>
                        <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-start">{t("expense_amount")}</th>
                        <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-end">{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {todayExpenses.map(expense => (
                        <tr key={expense.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                          <td className="px-6 py-4 text-gray-900 dark:text-white font-medium text-start">{expense.description}</td>
                          <td className="px-6 py-4 text-start font-bold text-red-600 dark:text-red-400">
                            {expense.amount.toLocaleString()} <span className="text-xs font-normal text-gray-500 m-1">{settings.currency}</span>
                          </td>
                          <td className="px-6 py-4 text-end">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => handleEditClick(expense)} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/10 rounded-lg"><Edit size={16}/></button>
                              <button onClick={(e) => handleDeleteClick(expense.id, e)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg"><Trash2 size={16}/></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8 bg-white/20 dark:bg-gray-800/20 rounded-xl">
                  {t('no_transactions_today') || 'لا توجد مصاريف اليوم'}
                </div>
              )}
            </div>

            {/* Previous Folders Sections */}
            {currentMonthDays.length > 0 && !selectedYear && !selectedMonth && (
               <div className="p-4 border-t border-gray-200 dark:border-gray-800 mt-2">
                  <h3 className="text-lg font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2 mb-4">
                    <Calendar size={20} className="text-blue-500" />
                    {t('previous_days')} - {format(new Date(parseInt(currentYear), parseInt(currentMonth) - 1, 1), "MMMM yyyy", { locale: currentLocale })}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                    {currentMonthDays.map(date => {
                        const dayExpenses = groupedExpenses[date];
                        const totalDay = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
                        return (
                          <MotionDiv
                            key={date}
                            whileHover={{ scale: 1.02, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setSelectedDate(date)}
                            className="bg-white/70 dark:bg-gray-800/70 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-all"
                          >
                            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-1">
                                <Calendar size={24} />
                            </div>
                            <h4 className="font-bold text-sm text-gray-800 dark:text-gray-100">
                                {format(parseISO(date), "dd MMM", { locale: currentLocale })}
                            </h4>
                            <div className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                                {dayExpenses.length} {t('transactions') || "بند"}
                            </div>
                            <div className="font-bold text-sm text-red-600 dark:text-red-400">
                                {totalDay.toLocaleString()} {settings.currency}
                            </div>
                          </MotionDiv>
                        );
                    })}
                  </div>
               </div>
            )}

            {currentYearMonths.length > 0 && !selectedYear && !selectedMonth && (
               <div className="p-4 border-t border-gray-200 dark:border-gray-800 mt-2">
                  <h3 className="text-lg font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2 mb-4">
                    <FileText size={20} className="text-blue-500" />
                    {t('previous_months')} - {currentYear}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                    {currentYearMonths.sort((a,b) => b.localeCompare(a)).map(month => {
                        const daysInMonth = hierarchicalFolders[currentYear][month];
                        const totalMonth = daysInMonth.reduce((sum, d) => sum + (groupedExpenses[d]?.reduce((s, e) => s + e.amount, 0) || 0), 0);
                        const countMonth = daysInMonth.reduce((sum, d) => sum + (groupedExpenses[d]?.length || 0), 0);
                        return (
                          <MotionDiv
                            key={month}
                            whileHover={{ scale: 1.02, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => {
                                setSelectedYear(currentYear);
                                setSelectedMonth(month);
                            }}
                            className="bg-white/70 dark:bg-gray-800/70 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-all"
                          >
                            <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-orange-600 dark:text-orange-400 mb-1">
                                <FileText size={24} />
                            </div>
                            <h4 className="font-bold text-sm text-gray-800 dark:text-gray-100">
                                {format(new Date(parseInt(currentYear), parseInt(month) - 1, 1), "MMMM", { locale: currentLocale })}
                            </h4>
                            <div className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                                {countMonth} {t('transactions')}
                            </div>
                            <div className="font-bold text-sm text-red-600 dark:text-red-400">
                                {totalMonth.toLocaleString()} {settings.currency}
                            </div>
                          </MotionDiv>
                        );
                    })}
                  </div>
               </div>
            )}

            {/* Hierarchical Navigation */}
            {(previousYears.length > 0 || selectedYear || selectedMonth) && (
                <div className="p-4 border-t border-gray-200 dark:border-gray-800 mt-2">
                    <div className="flex items-center gap-4 mb-4">
                        {(selectedYear || selectedMonth) && (
                            <button 
                                onClick={() => {
                                    if (selectedMonth) setSelectedMonth(null);
                                    else setSelectedYear(null);
                                }}
                                className="p-2 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        )}
                        <h3 className="text-lg font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                            <FileText size={20} className="text-gray-500" />
                            {selectedMonth ? t('previous_days') : selectedYear ? t('previous_months') : t('previous_years')}
                            {selectedYear && !selectedMonth && ` - ${selectedYear}`}
                            {selectedMonth && ` - ${format(new Date(parseInt(selectedYear as string), parseInt(selectedMonth) - 1, 1), "MMMM yyyy", { locale: currentLocale })}`}
                        </h3>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {/* Years View */}
                        {!selectedYear && previousYears.map(year => {
                            const monthsInYear = hierarchicalFolders[year];
                            const allDaysInYear = Object.values(monthsInYear).flat();
                            const count = allDaysInYear.reduce((sum, date) => sum + (groupedExpenses[date]?.length || 0), 0);
                            const total = allDaysInYear.reduce((sum, date) => sum + (groupedExpenses[date]?.reduce((s, e) => s + e.amount, 0) || 0), 0);
                            
                            return (
                                <MotionDiv
                                    key={year}
                                    whileHover={{ scale: 1.02, y: -2 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => setSelectedYear(year)}
                                    className="bg-white/70 dark:bg-gray-800/70 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-all"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-1">
                                        <FileText size={24} />
                                    </div>
                                    <h4 className="font-bold text-gray-800 dark:text-gray-100">{year}</h4>
                                    <div className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                                        {count} {t('transactions')}
                                    </div>
                                    <div className="font-bold text-sm text-red-600 dark:text-red-400">
                                        {total.toLocaleString()} {settings.currency}
                                    </div>
                                </MotionDiv>
                            );
                        })}

                        {/* Months View */}
                        {selectedYear && !selectedMonth && Object.keys(hierarchicalFolders[selectedYear]).sort((a,b) => b.localeCompare(a)).map(month => {
                            const daysInMonth = hierarchicalFolders[selectedYear as string][month];
                            const count = daysInMonth.reduce((sum, date) => sum + (groupedExpenses[date]?.length || 0), 0);
                            const total = daysInMonth.reduce((sum, date) => sum + (groupedExpenses[date]?.reduce((s, e) => s + e.amount, 0) || 0), 0);
                            
                            return (
                                <MotionDiv
                                    key={month}
                                    whileHover={{ scale: 1.02, y: -2 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => setSelectedMonth(month)}
                                    className="bg-white/70 dark:bg-gray-800/70 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-all"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-orange-600 dark:text-orange-400 mb-1">
                                        <FileText size={24} />
                                    </div>
                                    <h4 className="font-bold text-gray-800 dark:text-gray-100">
                                        {format(new Date(parseInt(selectedYear as string), parseInt(month) - 1, 1), "MMMM", { locale: currentLocale })}
                                    </h4>
                                    <div className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                                        {count} {t('transactions')}
                                    </div>
                                    <div className="font-bold text-sm text-red-600 dark:text-red-400">
                                        {total.toLocaleString()} {settings.currency}
                                    </div>
                                </MotionDiv>
                            );
                        })}

                        {/* Days View Hierarchical */}
                        {selectedYear && selectedMonth && hierarchicalFolders[selectedYear][selectedMonth].map(date => {
                            const dayExpenses = groupedExpenses[date];
                            const total = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
                            return (
                                <MotionDiv
                                    key={date}
                                    whileHover={{ scale: 1.02, y: -2 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => setSelectedDate(date)}
                                    className="bg-white/70 dark:bg-gray-800/70 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-2 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-all"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-1">
                                        <Calendar size={24} />
                                    </div>
                                    <h4 className="font-bold text-sm text-gray-800 dark:text-gray-100">
                                        {format(parseISO(date), "dd MMM", { locale: currentLocale })}
                                    </h4>
                                    <div className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                                        {dayExpenses.length} {t('transactions')}
                                    </div>
                                    <div className="font-bold text-sm text-red-600 dark:text-red-400">
                                        {total.toLocaleString()} {settings.currency}
                                    </div>
                                </MotionDiv>
                            );
                        })}
                    </div>
                </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col h-full bg-white dark:bg-gray-800/50 rounded-2xl overflow-hidden shadow-sm animate-in fade-in slide-in-from-bottom-4">
            {selectedDate && !isSearching && (
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-white dark:bg-gray-800 sticky top-0 z-10">
                 <div className="flex items-center gap-4">
                    <button onClick={() => setSelectedDate(null)} className="p-2 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors">
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <h4 className="font-bold text-gray-900 dark:text-white">
                            {format(parseISO(selectedDate), "dd MMMM yyyy", { locale: currentLocale })}
                        </h4>
                        <div className="text-xs text-gray-500">
                            {filteredExpenses.length} {t('transactions')} - {t('total')}: {filteredExpenses.reduce((s, e) => s + e.amount, 0).toLocaleString()} {settings.currency}
                        </div>
                    </div>
                 </div>
                 <button onClick={handleAddClick} className="p-2 bg-blue-600 text-white rounded-xl shadow-lg hover:bg-blue-700 transition-colors">
                    <Plus size={20} />
                 </button>
              </div>
            )}
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50/20 dark:bg-gray-900/40 border-b border-gray-100 dark:border-gray-700">
                    <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-start">{t("expense_description")}</th>
                    <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-start">{t("expense_amount")}</th>
                    {!selectedDate && <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-start">{t("expense_date")}</th>}
                    <th className="px-6 py-4 font-semibold text-gray-900 dark:text-white text-end">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  <AnimatePresence mode="popLayout">
                    {filteredExpenses.length > 0 ? (
                      filteredExpenses.map((expense) => (
                        <motion.tr
                          key={expense.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                        >
                          <td className="px-6 py-4 text-gray-900 dark:text-white font-medium text-start">{expense.description}</td>
                          <td className="px-6 py-4 text-gray-900 dark:text-white text-start">
                            <span className="font-bold text-red-600 dark:text-red-400">
                              {expense.amount.toLocaleString()}
                            </span>
                            <span className="text-xs text-gray-500 mr-1">{settings.currency}</span>
                          </td>
                          {!selectedDate && (
                            <td className="px-6 py-4 text-gray-500 dark:text-gray-400 text-start">
                              <div className="flex items-center gap-2 text-sm">
                                <Calendar className="w-4 h-4" />
                                {format(new Date(expense.date), "dd/MM/yyyy")}
                              </div>
                            </td>
                          )}
                          <td className="px-6 py-4 text-end">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => handleEditClick(expense)} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"><Edit size={18} /></button>
                              <button onClick={(e) => handleDeleteClick(expense.id, e)} className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 size={18} /></button>
                            </div>
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={selectedDate ? 3 : 4} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                          {t("no_expenses")}
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl"
          >
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
              {editingExpense ? <Edit className="w-6 h-6 text-blue-600" /> : <Plus className="w-6 h-6 text-blue-600" />}
              {editingExpense ? t("edit") : t("add_expense")}
            </h2>
            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("expense_description")}
                </label>
                <input
                  type="text"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white"
                  placeholder={t("expense_description")}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("expense_amount")}
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  value={formData.amount || ""}
                  onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white font-bold"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("expense_date")}
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl font-bold transition-colors shadow-lg shadow-blue-200 dark:shadow-none"
                >
                  {t("save")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingExpense(null);
                  }}
                  className="flex-1 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-white py-2.5 rounded-xl font-bold transition-colors"
                >
                  {t("cancel")}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {isDeleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center"
          >
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t("confirm_delete_title")}</h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">{t("confirm_delete_message")}</p>
            <div className="flex gap-3">
              <button
                onClick={confirmDeleteAction}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl font-bold transition-colors"
              >
                {t("delete")}
              </button>
              <button
                onClick={() => {
                  setIsDeleteConfirmOpen(false);
                  setIdToDelete(null);
                }}
                className="flex-1 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-white py-2.5 rounded-xl font-bold transition-colors"
              >
                {t("cancel")}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Expenses;
