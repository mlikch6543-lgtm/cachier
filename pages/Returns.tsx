import React, { useState, useEffect, useRef } from 'react';
import { storage } from '../services/storage';
import { Sale, Product, CartItem } from '../types';
import { useTranslation } from 'react-i18next';
import { Search, Plus, Minus, Trash2, CheckCircle, RotateCcw, X, PackageSearch, AlertCircle, Printer, FileDown, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { Receipt } from '../components/Receipt';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { saveAndOpenPDF } from '../services/exportUtils';

const MotionDiv = motion.div as any;

export const Returns: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [currentSale, setCurrentSale] = useState<Sale | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showSuccessPanel, setShowSuccessPanel] = useState(false);
  
  // Products modal state
  const [isProductsModalOpen, setIsProductsModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const receiptRef = useRef<HTMLDivElement>(null);

  const isRTL = i18n.language === 'ar';

  useEffect(() => {
    setProducts(storage.getProducts());
  }, []);

  const handleSearch = () => {
    setError('');
    setSuccess('');
    setCurrentSale(null);
    
    if (!invoiceNumber.trim()) {
      setError(t('enter_invoice_number') || 'Please enter an invoice number');
      return;
    }

    const sales = storage.getSales();
    const sale = sales.find(s => s.id.endsWith(invoiceNumber) || s.id === invoiceNumber);
    
    if (sale) {
      setCurrentSale(JSON.parse(JSON.stringify(sale))); // Deep copy to avoid mutating original state until saved
    } else {
      setError(t('invoice_not_found') || 'Invoice not found');
    }
  };

  const handleRemoveItem = (itemId: string) => {
    if (!currentSale) return;
    
    const updatedItems = currentSale.items.map(item => {
      if (item.id === itemId) {
        return { ...item, isReturned: true };
      }
      return item;
    });
    
    // Recalculate totals excluding returned items
    const activeItems = updatedItems.filter(i => !i.isReturned);
    const newSubtotal = activeItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const newTax = newSubtotal * (settings.taxRate / 100);
    const newTotal = newSubtotal + newTax - (currentSale.discount || 0);

    setCurrentSale({
      ...currentSale,
      items: updatedItems,
      subtotal: newSubtotal,
      tax: newTax,
      total: Math.max(0, newTotal)
    });
  };

  const handleUndoReturn = (itemId: string) => {
    if (!currentSale) return;
    
    const updatedItems = currentSale.items.map(item => {
      if (item.id === itemId) {
        return { ...item, isReturned: false };
      }
      return item;
    });
    
    // Recalculate totals
    const activeItems = updatedItems.filter(i => !i.isReturned);
    const newSubtotal = activeItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const newTax = newSubtotal * (settings.taxRate / 100);
    const newTotal = newSubtotal + newTax - (currentSale.discount || 0);

    setCurrentSale({
      ...currentSale,
      items: updatedItems,
      subtotal: newSubtotal,
      tax: newTax,
      total: Math.max(0, newTotal)
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    if (!currentSale) return;

    const updatedItems = currentSale.items.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    });

    // Recalculate totals
    const activeItems = updatedItems.filter(i => !i.isReturned);
    const newSubtotal = activeItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const newTax = newSubtotal * (settings.taxRate / 100);
    const newTotal = newSubtotal + newTax - (currentSale.discount || 0);

    setCurrentSale({
      ...currentSale,
      items: updatedItems,
      subtotal: newSubtotal,
      tax: newTax,
      total: Math.max(0, newTotal)
    });
  };

  const handleAddExchangeProduct = (product: Product) => {
    if (!currentSale) return;

    const existingItemIndex = currentSale.items.findIndex(i => i.id === product.id);
    let updatedItems = [...currentSale.items];

    if (existingItemIndex >= 0) {
      updatedItems[existingItemIndex].quantity += 1;
    } else {
      updatedItems.push({
        ...product,
        quantity: 1,
        discount: 0
      });
    }

    // Recalculate totals
    const activeItems = updatedItems.filter(i => !i.isReturned);
    const newSubtotal = activeItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const newTax = newSubtotal * (settings.taxRate / 100);
    const newTotal = newSubtotal + newTax - (currentSale.discount || 0);

    setCurrentSale({
      ...currentSale,
      items: updatedItems,
      subtotal: newSubtotal,
      tax: newTax,
      total: Math.max(0, newTotal)
    });
    
    setIsProductsModalOpen(false);
    setSuccess(t('product_added') || 'Product added successfully');
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleSaveChanges = () => {
    if (!currentSale) return;

    // Get original sale to compare for stock updates
    const originalSales = storage.getSales();
    const originalSale = originalSales.find(s => s.id === currentSale.id);
    
    if (!originalSale) {
      setError('Original invoice not found in database');
      return;
    }

    // 1. Update stock
    const allProducts = storage.getProducts();
    
    // First, add back all original items to stock (ignoring their isReturned status since we will re-deduct)
    originalSale.items.forEach(origItem => {
      if (!origItem.isReturned) {
        const pIndex = allProducts.findIndex(p => p.id === origItem.id);
        if (pIndex >= 0) {
          allProducts[pIndex].stock += origItem.quantity;
        }
      }
    });

    // Then, deduct the new items from stock (only those not returned)
    currentSale.items.forEach(newItem => {
      if (!newItem.isReturned) {
        const pIndex = allProducts.findIndex(p => p.id === newItem.id);
        if (pIndex >= 0) {
          allProducts[pIndex].stock -= newItem.quantity;
        }
      }
    });

    // Save updated products
    storage.saveProducts(allProducts);

    // Update the sale record
    const updatedSale = {
      ...currentSale,
      date: new Date().toISOString() // Update date to today
    };
    storage.updateSale(updatedSale);
    setCurrentSale(updatedSale);

    setSuccess(t('changes_saved') || 'Changes saved successfully');
    setShowSuccessPanel(true);
    
    // Refresh products list
    setProducts(storage.getProducts());
  };

  useEffect(() => {
    if (showSuccessPanel) {
      // Automatic print removed as per user request
    }
  }, [showSuccessPanel]);

  const handleDone = () => {
    setShowSuccessPanel(false);
    setCurrentSale(null);
    setInvoiceNumber('');
    setSuccess('');
  };

  const exportToPDF = async () => {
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
        const canvas = await html2canvas(printEl, {
            scale: 3, 
            useCORS: true
        });
        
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
        await saveAndOpenPDF(pdf, `Return_Receipt_${currentSale?.id}.pdf`);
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

  const handlePrint = () => {
    window.print();
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(productSearch.toLowerCase()) || 
    (p.barcode && p.barcode.includes(productSearch))
  );

  return (
    <>
      <div className="flex flex-col gap-4 p-4 no-print h-full">
        {!currentSale && (
          <>
            <div className="flex justify-between items-center shrink-0">
              <div>
                <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <RotateCcw className="text-blue-500" size={24} />
                  {t('returns_exchanges') || 'الاستبدال والاسترجاع'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {t('returns_desc') || 'إدارة المرتجعات واستبدال المنتجات للفواتير السابقة'}
                </p>
              </div>
            </div>

            <div className="glass-panel p-4 rounded-2xl flex items-center gap-4 shrink-0">
              <div className="relative flex-1 max-w-md">
                <Search className={`absolute top-1/2 transform -translate-y-1/2 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} size={18} />
                <input
                  type="text"
                  placeholder={t('search_invoice') || 'بحث عن فاتورة...'}
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className={`w-full py-2 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-inner focus:outline-none dark:shadow-none dark:text-white text-sm ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'}`}
                  dir={isRTL ? 'rtl' : 'ltr'}
                />
              </div>
              <button
                onClick={handleSearch}
                className="px-6 py-2 bg-slate-700 text-white rounded-xl hover:bg-slate-800 transition-colors shadow-md text-sm"
              >
                {t('search') || 'بحث'}
              </button>
            </div>
          </>
        )}

      <AnimatePresence>
        {error && (
          <MotionDiv
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl flex items-center gap-2"
          >
            <AlertCircle size={20} />
            {error}
          </MotionDiv>
        )}
        {success && (
          <MotionDiv
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center gap-2"
          >
            <CheckCircle size={20} />
            {success}
          </MotionDiv>
        )}
      </AnimatePresence>

      {currentSale && (
        <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
          {/* Invoice Details */}
          <div className="flex-1 glass-panel rounded-2xl flex flex-col overflow-hidden min-h-0">
            {showSuccessPanel ? (
              <div className="flex flex-col items-center justify-center h-full py-12 text-center p-6">
                <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 text-green-500 rounded-full flex items-center justify-center mb-6">
                  <CheckCircle size={48} />
                </div>
                <h2 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">
                  {t('changes_saved') || 'تم حفظ التغييرات بنجاح'}
                </h2>
                <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-md">
                  تم تحديث الفاتورة وتعديل المخزون بناءً على عمليات الاستبدال والاسترجاع.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                  <button
                    onClick={handlePrint}
                    className="flex-1 py-4 bg-blue-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-500/30 transition-all"
                  >
                    <Printer size={20} /> {t('print_receipt') || 'طباعة الفاتورة'}
                  </button>
                  <button
                    onClick={exportToPDF}
                    className="flex-1 py-4 bg-red-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-600 shadow-lg shadow-red-500/30 transition-all"
                  >
                    <FileDown size={20} /> {t('export_pdf') || 'تصدير PDF'}
                  </button>
                </div>
                <button
                  onClick={handleDone}
                  className="mt-6 w-full max-w-md py-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-white rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                >
                  {t('done') || 'تمام'}
                </button>
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-white/30 dark:border-slate-700 bg-white/10 flex justify-between items-center">
                  <div className="flex items-center gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-700 dark:text-white">
                        {t('invoice_details') || 'تفاصيل الفاتورة'} #{currentSale.id.slice(-6)}
                      </h2>
                      {currentSale.customerName && (
                        <div className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1 font-medium">
                          <User size={14} /> {currentSale.customerName}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => setIsProductsModalOpen(true)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-sm text-sm"
                    >
                      <Plus size={16} />
                      {t('add_exchange_product') || 'إضافة منتج للاستبدال'}
                    </button>
                  </div>
                  <span className="text-sm text-slate-500 font-bold">
                    {new Date(currentSale.date).toLocaleString('en-GB', { numberingSystem: 'latn' })}
                  </span>
                </div>
                
                <div className="flex-1 overflow-auto p-4">
                  <table className="w-full text-start border-collapse" dir={isRTL ? 'rtl' : 'ltr'}>
                    <thead className="bg-white/40 dark:bg-slate-800/40 sticky top-0 backdrop-blur-sm z-10 border-b border-white/50 dark:border-slate-700">
                      <tr>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200">{t('product') || 'المنتج'}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200">{t('price') || 'السعر'}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200">{t('quantity') || 'الكمية'}</th>
                        <th className="p-3 font-semibold text-slate-600 dark:text-slate-200">{t('total') || 'الإجمالي'}</th>
                        <th className={`p-3 font-semibold text-slate-600 dark:text-slate-200 text-end`}>{t('actions') || 'إجراءات'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700">
                      {currentSale.items.map(item => (
                        <tr key={item.id} className={`hover:bg-white/30 dark:hover:bg-white/5 transition-colors ${item.isReturned ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                          <td className={`p-3 font-medium text-slate-700 dark:text-slate-200 ${item.isReturned ? 'line-through text-red-400/80 dark:text-red-400/60' : ''}`}>{item.name}</td>
                          <td className={`p-3 text-slate-600 dark:text-slate-300 ${item.isReturned ? 'line-through text-red-400/80 dark:text-red-400/60' : ''}`}>{settings.currency} {item.price.toFixed(2)}</td>
                          <td className="p-3">
                            {!item.isReturned ? (
                              <div className="flex items-center gap-2">
                                <button onClick={() => handleUpdateQuantity(item.id, -1)} className="p-1 rounded-full bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 shadow-sm transition-colors">
                                  <Minus size={14} />
                                </button>
                                <span className="w-8 text-center font-bold text-slate-700 dark:text-slate-200">{item.quantity}</span>
                                <button onClick={() => handleUpdateQuantity(item.id, 1)} className="p-1 rounded-full bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 shadow-sm transition-colors">
                                  <Plus size={14} />
                                </button>
                              </div>
                            ) : (
                              <span className="w-8 text-center font-bold text-red-400/80 dark:text-red-400/60 line-through block">{item.quantity}</span>
                            )}
                          </td>
                          <td className={`p-3 font-bold text-slate-700 dark:text-slate-200 ${item.isReturned ? 'line-through text-red-400/80 dark:text-red-400/60' : ''}`}>{settings.currency} {(item.price * item.quantity).toFixed(2)}</td>
                          <td className={`p-3 text-end`}>
                            {!item.isReturned ? (
                              <button 
                                onClick={() => handleRemoveItem(item.id)}
                                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                                title={t('return_item') || 'استرجاع'}
                              >
                                <RotateCcw size={18} />
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleUndoReturn(item.id)}
                                className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                                title={t('undo_return') || 'تراجع عن الاسترجاع'}
                              >
                                <RotateCcw size={18} className="transform -scale-x-100" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {currentSale.items.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-400 dark:text-slate-500">
                            {t('no_items') || 'لا توجد منتجات'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Summary & Actions */}
          {!showSuccessPanel && (
            <div className="w-full lg:w-80 flex flex-col gap-4 shrink-0 overflow-y-auto">
            <div className="glass-panel p-6 rounded-2xl">
              <h3 className="text-lg font-bold text-slate-700 dark:text-white mb-4 border-b border-slate-200 dark:border-slate-700 pb-2">
                {t('summary') || 'الملخص'}
              </h3>
              <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 mb-6">
                <div className="flex justify-between items-center">
                  <span>{t('subtotal')}</span>
                  <span>{settings.currency} {currentSale.subtotal.toFixed(2)}</span>
                </div>
                {currentSale.discount > 0 && (
                  <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
                    <span>{t('discount')}</span>
                    <span>-{settings.currency} {currentSale.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold text-slate-800 dark:text-white pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span>{t('total')}</span>
                  <span>{settings.currency} {currentSale.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  onClick={handleSaveChanges}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors font-bold shadow-lg flex items-center justify-center gap-2"
                >
                  <CheckCircle size={20} />
                  {t('save_changes') || 'حفظ التغييرات'}
                </button>
                
                <button 
                  onClick={handlePrint}
                  className="w-full py-3 bg-slate-700 dark:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-slate-800 dark:hover:bg-slate-900 shadow-lg"
                >
                  <Printer size={18} /> {t('print_receipt') || 'طباعة الفاتورة'}
                </button>
                
                <button 
                  onClick={exportToPDF}
                  className="w-full py-3 bg-red-500 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-red-600 shadow-lg"
                >
                  <FileDown size={18} /> {t('export_pdf') || 'تصدير PDF'}
                </button>
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* Products Modal for Exchange */}
      <AnimatePresence>
        {isProductsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <MotionDiv
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <PackageSearch size={24} className="text-blue-500" />
                  {t('select_product') || 'اختر منتجاً'}
                </h3>
                <button 
                  onClick={() => setIsProductsModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                <div className="relative">
                  <Search className={`absolute top-1/2 transform -translate-y-1/2 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} size={20} />
                  <input
                    type="text"
                    placeholder={t('search_product') || 'بحث عن منتج...'}
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className={`w-full py-3 rounded-xl bg-slate-100 dark:bg-slate-800 border-none focus:ring-2 focus:ring-blue-500 dark:text-white ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'}`}
                    dir={isRTL ? 'rtl' : 'ltr'}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {filteredProducts.map(product => (
                    <div
                      key={product.id}
                      onClick={() => handleAddExchangeProduct(product)}
                      className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-xl cursor-pointer hover:border-blue-500 hover:shadow-md transition-all flex flex-col items-center text-center"
                    >
                      <div className="w-20 h-20 mb-3 rounded-lg overflow-hidden bg-white">
                        <img src={product.image || undefined} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <h4 className="font-bold text-slate-700 dark:text-slate-200 line-clamp-2 mb-1">{product.name}</h4>
                      <div className="text-sm text-slate-500 mb-2">{product.stock} {t('in_stock') || 'في المخزن'}</div>
                      <div className="mt-auto font-bold text-blue-600 dark:text-blue-400">
                        {settings.currency} {product.price.toFixed(2)}
                      </div>
                    </div>
                  ))}
                  {filteredProducts.length === 0 && (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      {t('no_products_found') || 'لم يتم العثور على منتجات'}
                    </div>
                  )}
                </div>
              </div>
            </MotionDiv>
          </div>
        )}
      </AnimatePresence>
      </div>

      {/* Print Templates */}
      <div className="hidden print-only" ref={receiptRef}>
        {currentSale && <Receipt sale={currentSale} settings={settings} />}
      </div>
    </>
  );
};
