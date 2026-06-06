

import React, { useState, useEffect, useRef } from 'react';
import { Customer, Sale, DebtPayment } from '../types';
import { storage } from '../services/storage';
import { useTranslation } from 'react-i18next';
import { Plus, Edit, Trash, X, Save, User, Phone, FileText, Calendar, DollarSign, Download, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../contexts/AppContext';
// @ts-ignore
import * as XLSX from 'xlsx';
// @ts-ignore
import html2canvas from 'html2canvas-pro';
// @ts-ignore
import jsPDF from 'jspdf';
import { saveAndOpenPDF } from '../services/exportUtils';

const MotionDiv = motion.div as any;

interface StatementItem {
    id: string;
    date: string;
    type: 'sale' | 'payment';
    amount: number;
    details: string;
    balance?: number;
}

export const CustomersPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [debtPayments, setDebtPayments] = useState<DebtPayment[]>([]);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formData, setFormData] = useState<Partial<Customer>>({});

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<string | null>(null);

  // Debt History Modal
  const [viewingDebtCustomer, setViewingDebtCustomer] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const statementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    refreshData();
  }, []);

  const refreshData = () => {
    setCustomers(storage.getCustomers());
    setSales(storage.getSales());
    setDebtPayments(storage.getDebtPayments());
  };

  const getCustomerDebt = (customerId: string) => {
    const totalCredit = sales
      .filter(s => s.customerId === customerId && s.paymentMethod === 'credit')
      .reduce((acc, curr) => acc + curr.total, 0);
    
    const totalPaid = debtPayments
      .filter(p => p.customerId === customerId)
      .reduce((acc, curr) => acc + curr.amount, 0);

    return totalCredit - totalPaid;
  };

  const getStatement = (customerId: string): StatementItem[] => {
      const creditSales = sales
        .filter(s => s.customerId === customerId && s.paymentMethod === 'credit')
        .map(s => {
            // Generate detailed string of items: "Coffee (2), Tea (1)"
            const itemsSummary = s.items.map(i => `${i.name} (${i.quantity})`).join('، ');
            return {
                id: s.id,
                date: s.date,
                type: 'sale' as const,
                amount: s.total,
                // Force Arabic details
                details: `${t('sale_invoice')} #${s.id.slice(-6)}: ${itemsSummary}`
            };
        });
      
      const payments = debtPayments
        .filter(p => p.customerId === customerId)
        .map(p => ({
            id: p.id,
            date: p.date,
            type: 'payment' as const,
            amount: p.amount,
            details: t('payment_received')
        }));

      const allItems = [...creditSales, ...payments].sort((a, b) => 
          new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      let runningBalance = 0;
      return allItems.map(item => {
          if (item.type === 'sale') runningBalance += item.amount;
          else runningBalance -= item.amount;
          return { ...item, balance: runningBalance };
      });
  };

  const handleOpenModal = (customer?: Customer) => {
    if (customer) {
      setEditingCustomer(customer);
      setFormData(customer);
    } else {
      setEditingCustomer(null);
      setFormData({
        name: '',
        phone: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setCustomerToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (customerToDelete) {
      storage.deleteCustomer(customerToDelete);
      refreshData();
      setCustomerToDelete(null);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name) {
      const customerToSave = {
        ...formData,
        id: editingCustomer ? editingCustomer.id : Date.now().toString()
      } as Customer;
      
      storage.saveCustomer(customerToSave);
      refreshData();
      setIsModalOpen(false);
    }
  };

  const handleAddPayment = (e: React.FormEvent) => {
      e.preventDefault();
      if (!viewingDebtCustomer || !paymentAmount) return;
      
      const amount = parseFloat(paymentAmount);
      if (amount <= 0) return;

      const payment: DebtPayment = {
          id: Date.now().toString(),
          customerId: viewingDebtCustomer.id,
          amount: amount,
          date: new Date().toISOString()
      };

      storage.addDebtPayment(payment);
      setPaymentAmount('');
      refreshData(); // Updates the UI instantly
  };

  const exportStatementPDF = async () => {
    if (!statementRef.current || !viewingDebtCustomer) return;

    const element = statementRef.current;
    
    // Temporarily force RTL, white background, and fixed desktop width for capture
    const originalStyle = element.style.cssText;
    
    // Check if dark mode is active and temporarily disable it so the PDF looks like a clean document
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) document.documentElement.classList.remove('dark');
    
    // set fixed desktop width off-screen
    element.style.cssText = `
      position: absolute !important;
      top: -9999px !important;
      left: 0 !important;
      width: 1000px !important;
      max-width: none !important;
      background-color: white !important;
      color: black !important;
      direction: rtl !important;
      padding: 40px !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
    `;
    
    try {
        const canvas = await html2canvas(element, { 
          scale: 2, 
          useCORS: true,
          windowWidth: 1000,
          backgroundColor: '#ffffff'
        });
        
        // Restore style immediately after capture
        element.style.cssText = originalStyle;
        if (isDark) document.documentElement.classList.add('dark');

        const imgData = canvas.toDataURL('image/png');

        const imgWidth = 210;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [imgWidth, Math.max(297, imgHeight)]
        });
        
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
        await saveAndOpenPDF(pdf, `Statement_${viewingDebtCustomer.name}.pdf`);
    } catch (error) {
        console.error("PDF generation failed", error);
        
        // Restore style on error
        element.style.cssText = originalStyle;
        if (isDark) document.documentElement.classList.add('dark');
    }
  };

  const exportStatementExcel = () => {
      if (!viewingDebtCustomer) return;
      
      const statement = getStatement(viewingDebtCustomer.id);
      
      // Explicitly using Arabic Headers
      const data = statement.map(item => ({
          "التاريخ": new Date(item.date).toLocaleDateString('ar-EG'),
          "نوع العملية": item.type === 'sale' ? "فاتورة مبيعات (آجل)" : "سداد دفعة",
          "التفاصيل": item.details,
          "مدين (عليه)": item.type === 'sale' ? item.amount : 0,
          "دائن (دفع)": item.type === 'payment' ? item.amount : 0,
          "الرصيد المتبقي": item.balance
      }));

      const worksheet = XLSX.utils.json_to_sheet(data);
      // Set column widths
      const wscols = [
        {wch: 15}, // Date
        {wch: 20}, // Type
        {wch: 50}, // Details - Wider for product list
        {wch: 12}, // Debit
        {wch: 12}, // Credit
        {wch: 15}  // Balance
      ];
      worksheet['!cols'] = wscols;
      // Make it RTL
      if(!worksheet['!views']) worksheet['!views'] = [];
      worksheet['!views'].push({ rightToLeft: true });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "كشف الحساب");
      XLSX.writeFile(workbook, `Statement_${viewingDebtCustomer.name}.xlsx`);
  };

  const statementData = viewingDebtCustomer ? getStatement(viewingDebtCustomer.id) : [];

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-700">{t('customers')}</h2>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 text-white shadow-lg hover:bg-blue-600 transition-all"
        >
          <Plus size={18} /> {t('add_customer')}
        </button>
      </div>

      <div className="flex-1 overflow-auto rounded-2xl shadow-inner bg-[#e0e5ec]/50 p-1">
        <table className="w-full text-start border-collapse" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
          <thead className="bg-white/40 sticky top-0 backdrop-blur-sm z-10">
            <tr>
              <th className="p-4 font-semibold text-slate-600 rounded-tl-xl text-start">{t('customer_name')}</th>
              <th className="p-4 font-semibold text-slate-600 text-start">{t('phone')}</th>
              <th className="p-4 font-semibold text-slate-600 text-start">{t('total_debt')}</th>
              <th className="p-4 font-semibold text-slate-600 rounded-tr-xl text-end">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50">
            {customers.map(customer => {
              const debt = getCustomerDebt(customer.id);
              return (
                <tr key={customer.id} className="hover:bg-white/30 transition-colors">
                  <td className="p-4 font-medium text-slate-700 text-start">
                    <div className="flex items-center gap-3 justify-start">
                        <div className="p-2 bg-blue-100 text-blue-500 rounded-full">
                        <User size={16} />
                        </div>
                        {customer.name}
                    </div>
                  </td>
                  <td className="p-4 text-slate-500 text-start">{customer.phone}</td>
                  <td className={`p-4 font-bold text-start ${debt > 0 ? 'text-red-500' : 'text-green-500'}`}>
                    {debt > 0 ? `${settings.currency} ${debt.toFixed(2)}` : t('no_debt')}
                  </td>
                  <td className="p-4 text-end">
                    <div className="flex justify-end">
                        <button 
                            onClick={() => {
                                setViewingDebtCustomer(customer);
                                setPaymentAmount('');
                            }} 
                            className="p-2 text-amber-500 hover:bg-amber-50 rounded-lg mx-1"
                            title={t('debt_details')}
                        >
                        <FileText size={16} />
                        </button>
                        <button onClick={() => handleOpenModal(customer)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg mx-1">
                        <Edit size={16} />
                        </button>
                        {customer.id !== '1' && (
                        <button onClick={() => handleDeleteClick(customer.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg mx-1">
                            <Trash size={16} />
                        </button>
                        )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Customer Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <MotionDiv 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-panel p-6 rounded-2xl w-full max-w-md m-4"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-700">{editingCustomer ? t('edit') : t('add_customer')}</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-red-50 text-slate-500 rounded-full">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600 flex items-center gap-2"><User size={14}/> {t('customer_name')}</label>
                <input 
                  className="p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none w-full" 
                  value={formData.name || ''}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600 flex items-center gap-2"><Phone size={14}/> {t('phone')}</label>
                <input 
                  className="p-3 rounded-xl bg-[#e0e5ec] shadow-inner focus:outline-none w-full" 
                  value={formData.phone || ''}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                />
              </div>
              
              <button type="submit" className="w-full py-3 bg-blue-500 text-white rounded-xl font-bold shadow-lg hover:bg-blue-600 mt-4 flex items-center justify-center gap-2">
                <Save size={18} /> {t('save')}
              </button>
            </form>
          </MotionDiv>
        </div>
      )}

      {/* Expanded Statement & Debt History Modal */}
      {viewingDebtCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <MotionDiv 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-panel p-0 rounded-2xl w-full max-w-4xl m-4 overflow-hidden flex flex-col max-h-[90vh]"
          >
             <div className="p-6 border-b border-white/50 flex justify-between items-center bg-white/30">
              <div>
                <h3 className="text-xl font-bold text-slate-700">{t('debt_details')}</h3>
                <p className="text-sm text-slate-500">{viewingDebtCustomer.name} - {viewingDebtCustomer.phone}</p>
              </div>
              <div className="flex gap-2">
                <button 
                    onClick={exportStatementPDF} 
                    className="flex items-center gap-2 px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm"
                >
                    <Printer size={16} /> PDF
                </button>
                <button 
                    onClick={exportStatementExcel} 
                    className="flex items-center gap-2 px-3 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors text-sm"
                >
                    <Download size={16} /> Excel
                </button>
                <button onClick={() => setViewingDebtCustomer(null)} className="p-2 hover:bg-red-50 text-slate-500 rounded-full ml-2">
                    <X size={20} />
                </button>
              </div>
            </div>

            {/* Content Container (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* 1. Payment Form */}
                <div className="bg-white/40 p-4 rounded-xl border border-white/50 flex flex-col md:flex-row items-center gap-4 justify-between">
                    <div className="flex-1 w-full">
                        <label className="text-sm font-bold text-slate-700 mb-1 block">{t('pay_debt')}</label>
                        <form onSubmit={handleAddPayment} className="flex gap-2">
                            <input 
                                type="number" 
                                placeholder={t('amount_paid')}
                                className="flex-1 p-2 rounded-lg bg-white/80 border-none shadow-inner focus:outline-none"
                                value={paymentAmount}
                                onChange={e => setPaymentAmount(e.target.value)}
                                min="0.01"
                                step="0.01"
                            />
                            <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded-lg font-bold hover:bg-blue-600">
                                {t('save')}
                            </button>
                        </form>
                    </div>
                    <div className="text-right">
                         <div className="text-xs text-slate-500 uppercase">{t('balance')}</div>
                         <div className={`text-2xl font-bold ${getCustomerDebt(viewingDebtCustomer.id) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                             {settings.currency} {getCustomerDebt(viewingDebtCustomer.id).toFixed(2)}
                         </div>
                    </div>
                </div>

                {/* 2. Statement Table (The part to be exported) */}
                <div ref={statementRef} className="bg-white p-6 rounded-xl shadow-sm min-h-[300px]" dir="rtl">
                    <div className="text-center mb-6 border-b border-gray-200 pb-4 hidden print-block" style={{display: 'block'}}>
                        <h2 className="text-xl font-bold text-gray-800">{settings.storeName}</h2>
                        <h3 className="text-lg text-gray-600">{t('statement_period')} - {viewingDebtCustomer.name}</h3>
                        <p className="text-sm text-gray-400">{new Date().toLocaleDateString('ar-EG')}</p>
                    </div>

                    {statementData.length === 0 ? (
                         <div className="text-center text-slate-400 py-10">{t('no_debt')}</div>
                    ) : (
                        <table className="w-full text-right" dir="rtl">
                            <thead className="bg-gray-50 border-y border-gray-200">
                                <tr>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-right">{t('date')}</th>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-right">{t('transaction_type')}</th>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-right">{t('view_details')}</th>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-left text-red-500">{t('total_debt')} (+)</th>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-left text-green-500">{t('amount_paid')} (-)</th>
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 text-left">{t('balance')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {statementData.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="py-3 px-4 text-sm text-gray-700">
                                            {new Date(item.date).toLocaleDateString('ar-EG')}
                                        </td>
                                        <td className="py-3 px-4 text-sm font-medium">
                                            {item.type === 'sale' ? (
                                                <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs">{t('type_sale')}</span>
                                            ) : (
                                                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">{t('type_payment')}</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-sm text-gray-600 max-w-xs">{item.details}</td>
                                        <td className="py-3 px-4 text-sm text-left font-medium text-red-600">
                                            {item.type === 'sale' ? item.amount.toFixed(2) : '-'}
                                        </td>
                                        <td className="py-3 px-4 text-sm text-left font-medium text-green-600">
                                            {item.type === 'payment' ? item.amount.toFixed(2) : '-'}
                                        </td>
                                        <td className="py-3 px-4 text-sm text-left font-bold text-gray-800">
                                            {item.balance?.toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="border-t-2 border-gray-200">
                                <tr>
                                    <td colSpan={5} className="py-4 px-4 text-left font-bold text-gray-800">{t('balance')}</td>
                                    <td className="py-4 px-4 text-left font-bold text-blue-600 text-lg">
                                        {statementData[statementData.length - 1]?.balance?.toFixed(2) || '0.00'}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    )}
                    <div className="flex justify-center items-center pt-8 mt-8 border-t border-gray-100 text-center">
                        <p className="text-xl font-bold text-gray-800">
                            {i18n.language === 'ar' ? 'اعداد : جرجس رضا' : 'Prepared By: Gerges Reda'}
                        </p>
                    </div>
                </div>
            </div>
          </MotionDiv>
        </div>
      )}

      {/* Confirm Delete Modal */}
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        title={t('confirm_delete_title')}
        message={t('confirm_delete_message')}
      />
    </div>
  );
};