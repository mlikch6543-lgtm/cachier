
import React, { useState, useEffect, useRef } from 'react';
import { Product, Sale, Customer } from '../types';
import { storage } from '../services/storage';
import { useApp } from '../contexts/AppContext';
import { useTranslation } from 'react-i18next';
import { Search, Plus, Minus, Trash2, Printer, Banknote, ScanBarcode, AlertCircle, CheckCircle, FileSpreadsheet, FileText, RotateCcw, User, ChevronDown, CreditCard, Divide, Clock, Percent, Calculator, ShoppingCart, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { DraggableCalculator } from '../components/DraggableCalculator';
import { DraggableScanner } from '../components/DraggableScanner';
import { Receipt } from '../components/Receipt';
// @ts-ignore
import * as XLSX from 'xlsx';
// @ts-ignore
import html2canvas from 'html2canvas-pro';
// @ts-ignore
import jsPDF from 'jspdf';
import { saveAndOpenPDF } from '../services/exportUtils';
import { playBeep, playErrorSound } from '../services/audio';

const MotionDiv = motion.div as any;

export const POS: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, settings, cart, addToCart, updateQuantity, setQuantity, removeFromCart, clearCart, selectedCustomer, setSelectedCustomer } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Payment Method State
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'split' | 'credit'>('cash');
  const [discount, setDiscount] = useState<number>(0);

  // Customer Selection State
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  // State for the receipt
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [showSuccessPanel, setShowSuccessPanel] = useState(false);

  // Scanner Feedback State
  const [scanFeedback, setScanFeedback] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  // Calculator State
  const [showCalculator, setShowCalculator] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartRef = useRef(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const isRTL = i18n.language === 'ar';

  useEffect(() => {
    if (showSuccessPanel && lastSale) {
      // Automatic print removed as per user request
    }
  }, [showSuccessPanel, lastSale]);

  useEffect(() => {
    setProducts(storage.getProducts());
    setAllCustomers(storage.getCustomers());
    // Set default customer if none selected
    if (!selectedCustomer) {
        const walkIn = storage.getCustomers().find(c => c.id === '1');
        if (walkIn) setSelectedCustomer(walkIn);
    }
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, []);

  useEffect(() => {
    if (scanFeedback) {
      const timer = setTimeout(() => setScanFeedback(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [scanFeedback]);

  // Global Keyboard Scanner Listener (USB/Bluetooth Scanners)
  useEffect(() => {
    let barcodeBuffer = '';
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      const now = Date.now();
      
      // Hardware scanners typically type very fast
      if (now - lastKeyTime > 50) {
        barcodeBuffer = '';
      }
      lastKeyTime = now;

      if (e.key === 'Enter') {
        if (barcodeBuffer.length > 2) {
          const product = products.find(p => p.barcode === barcodeBuffer);
          if (product) {
            const alreadyInCart = cartRef.current.some(item => item.id === product.id);
            if (alreadyInCart) {
              playErrorSound();
              setScanFeedback({ type: 'error', message: t('product_already_in_cart') || 'Product already in cart' });
              barcodeBuffer = '';
              return;
            }
            playBeep();
            handleAddToCart(product);
            setScanFeedback({ type: 'success', message: `${t('added')} ${product.name}` });
          } else {
            playErrorSound();
            setScanFeedback({ type: 'error', message: `${t('product_not_found')}: ${barcodeBuffer}` });
          }
          barcodeBuffer = '';
        }
      } else if (e.key.length === 1) {
        barcodeBuffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products, t]);

  const handleAddToCart = (product: Product) => {
    const isRTL = i18n.language === 'ar';
    
    const alreadyInCart = cart.some(item => item.id === product.id);
    if (alreadyInCart) {
      playErrorSound();
      setScanFeedback({ type: 'error', message: t('product_already_in_cart') || 'Product already in cart' });
      return;
    }

    if (product.stock <= 0) {
      setScanFeedback({ type: 'error', message: isRTL ? 'عذراً لا يوجد كمية كافية من هذا المنتج' : 'This product is out of stock' });
      return;
    }
    
    const existing = cart.find(item => item.id === product.id);
    if (existing && existing.quantity >= product.stock) {
      setScanFeedback({ type: 'error', message: isRTL ? 'لا يوجد المزيد من هذا المنتج في المخزن' : 'No more of this product in stock' });
      return;
    }

    addToCart(product);
    setSearchTerm('');
  };

  // Barcode Scanner Logic
  useEffect(() => {
    let buffer = "";
    let lastTime = 0;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if ((target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && target !== searchInputRef.current) return;

      const now = Date.now();
      if (now - lastTime > 100) { 
        buffer = "";
      }
      lastTime = now;

      if (e.key === 'Enter') {
        if (buffer) {
          const product = products.find(p => p.barcode === buffer);
          if (product) {
            const alreadyInCart = cartRef.current.some(item => item.id === product.id);
            if (alreadyInCart) {
              playErrorSound();
              setScanFeedback({ type: 'error', message: t('product_already_in_cart') || 'Product already in cart' });
              buffer = "";
              return;
            }
            playBeep();
            handleAddToCart(product);
          } else {
            playErrorSound();
            setScanFeedback({ type: 'error', message: `${t('product_not_found')}: ${buffer}` });
          }
          buffer = "";
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [products, cart, i18n.language, t]);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.barcode.includes(searchTerm);
    return matchesSearch;
  });

  const filteredCustomers = allCustomers.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) || 
    c.phone.includes(customerSearch)
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const term = searchTerm.trim();
      if (!term) return;
      
      const barcodeMatch = products.find(p => p.barcode === term);
      if (barcodeMatch) {
        const alreadyInCart = cart.some(item => item.id === barcodeMatch.id);
        if (alreadyInCart) {
          playErrorSound();
          setScanFeedback({ type: 'error', message: t('product_already_in_cart') || 'Product already in cart' });
          return;
        }
        playBeep();
        handleAddToCart(barcodeMatch);
      } else if (filteredProducts.length === 0) {
        playErrorSound();
        setScanFeedback({ type: 'error', message: `${t('product_not_found')}: ${term}` });
      }
    }
  };

  const totals = cart.reduce((acc, item) => {
    const itemTotal = item.price * item.quantity;
    return {
      subtotal: acc.subtotal + itemTotal,
      count: acc.count + item.quantity
    };
  }, { subtotal: 0, count: 0 });

  const finalTotal = Math.max(0, totals.subtotal - discount);

  const handlePaymentMethodChange = (method: 'cash' | 'card' | 'split' | 'credit') => {
      if (method === 'credit' && selectedCustomer?.id === '1') {
          setScanFeedback({ type: 'error', message: t('cant_credit_walkin') });
          return;
      }
      setPaymentMethod(method);
  }

  const handleCheckout = () => {
    if (cart.length === 0) return;
    
    if (paymentMethod === 'credit' && selectedCustomer?.id === '1') {
        setScanFeedback({ type: 'error', message: t('cant_credit_walkin') });
        return;
    }

    const sale: Sale = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      items: [...cart],
      subtotal: totals.subtotal,
      tax: 0,
      discount: discount,
      total: finalTotal,
      paymentMethod: paymentMethod,
      cashierId: user?.id || 'unknown',
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name
    };

    storage.addSale(sale);
    setLastSale(sale);
    clearCart();
    setDiscount(0); 
    setPaymentMethod('cash'); 
    const walkIn = allCustomers.find(c => c.id === '1');
    if (walkIn) setSelectedCustomer(walkIn);

    setProducts(storage.getProducts());
    setShowSuccessPanel(true);
  };

  const handleNewOrder = () => {
    setShowSuccessPanel(false);
    setLastSale(null);
    setDiscount(0);
    if (searchInputRef.current) searchInputRef.current.focus();
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setIsCustomerModalOpen(false);
    if (customer.id === '1' && paymentMethod === 'credit') {
        setPaymentMethod('cash');
    }
  };

  const exportToExcel = () => {
    if (!lastSale) return;

    const data = lastSale.items.map(item => ({
      [t('item')]: item.name,
      [t('qty')]: item.quantity,
      [t('price')]: item.price,
      [t('total')]: item.price * item.quantity
    }));

    data.push({ [t('item')]: '', [t('qty')]: '', [t('price')]: '', [t('total')]: '' }); 
    data.push({ [t('item')]: t('customer'), [t('qty')]: lastSale.customerName || '', [t('price')]: '', [t('total')]: '' });
    if (lastSale.discount > 0) {
        data.push({ [t('item')]: t('discount'), [t('qty')]: '', [t('price')]: '', [t('total')]: lastSale.discount });
    }
    data.push({ [t('item')]: t('total'), [t('qty')]: '', [t('price')]: '', [t('total')]: lastSale.total });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Receipt");
    XLSX.writeFile(workbook, `Receipt_${lastSale.id}.xlsx`);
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
        await saveAndOpenPDF(pdf, `Receipt_${lastSale?.id}.pdf`);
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

  return (
    <>
      {showCalculator && <DraggableCalculator onClose={() => setShowCalculator(false)} />}
      {showScanner && (
        <DraggableScanner 
          onClose={() => setShowScanner(false)} 
          onScan={(barcode) => {
            const product = products.find(p => p.barcode === barcode);
            if (product) {
              const alreadyInCart = cartRef.current.some(item => item.id === product.id);
              if (alreadyInCart) {
                playErrorSound();
                setScanFeedback({ type: 'error', message: `${t('product_already_in_cart') || 'Product already in cart'}` });
                return;
              }
              playBeep();
              handleAddToCart(product);
              setScanFeedback({ type: 'success', message: `${t('added')} ${product.name}` });
            } else {
              playErrorSound();
              setScanFeedback({ type: 'error', message: `${t('product_not_found')}: ${barcode}` });
            }
          }} 
        />
      )}
      
      <div className="flex h-full gap-6 relative no-print">
        <AnimatePresence>
          {scanFeedback && (
            <MotionDiv
              initial={{ opacity: 0, y: -50, x: '-50%' }}
              animate={{ opacity: 1, y: 20, x: '-50%' }}
              exit={{ opacity: 0, y: -50, x: '-50%' }}
              className={`fixed top-0 left-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl backdrop-blur-md border border-white/50 flex items-center gap-3 ${
                scanFeedback.type === 'success' ? 'bg-green-500/80 text-white' : 'bg-red-500/80 text-white'
              }`}
            >
              {scanFeedback.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
              <span className="font-medium">{scanFeedback.message}</span>
            </MotionDiv>
          )}
        </AnimatePresence>

        <div className="flex-1 flex flex-col gap-6">
          <div className="flex gap-4 items-center">
            <div className="relative flex-1">
              <Search className={`absolute top-1/2 transform -translate-y-1/2 text-slate-400 ${isRTL ? 'left-4' : 'left-4'}`} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder={t('search_product')}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="w-full pl-12 pr-4 py-3 rounded-xl bg-[#e0e5ec] border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] focus:outline-none dark:shadow-none"
                dir={isRTL ? 'rtl' : 'ltr'}
              />
              <div className={`absolute top-1/2 transform -translate-y-1/2 text-slate-400 flex items-center gap-1 ${isRTL ? 'right-auto left-3' : 'right-3'}`}>
                 <MotionDiv
                   animate={scanFeedback?.type === 'success' ? { scale: [1, 1.2, 1], color: '#10b981' } : {}}
                 >
                   <ScanBarcode size={20} className={scanFeedback?.type === 'error' ? 'text-red-500' : ''} />
                 </MotionDiv>
              </div>
            </div>
            
            <button
                onClick={() => setShowScanner(!showScanner)}
                className={`p-3 rounded-xl shadow-lg transition-all active:scale-95 ${
                    showScanner 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-700 dark:text-slate-200'
                }`}
                title={t('scanner') || "Scanner"}
            >
                <ScanBarcode size={20} />
            </button>

            <button
                onClick={() => setShowCalculator(!showCalculator)}
                className={`p-3 rounded-xl shadow-lg transition-all active:scale-95 ${
                    showCalculator 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-700 dark:text-slate-200'
                }`}
                title="Calculator"
            >
                <Calculator size={20} />
            </button>
            <button
                onClick={() => setIsCartOpen(true)}
                className="p-3 rounded-xl shadow-lg transition-all active:scale-95 bg-blue-600 text-white hover:bg-blue-700 relative"
                title={t('current_order')}
            >
                <ShoppingCart size={20} />
                {cart.length > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)}
                  </span>
                )}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto pb-4">
            {filteredProducts.map(product => {
              const cartItem = cart.find(item => item.id === product.id);
              const isSelected = !!cartItem;
              return (
              <MotionDiv
                key={product.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleAddToCart(product)}
                className={`glass-panel p-4 rounded-2xl cursor-pointer flex flex-col items-center text-center h-full transition-all relative ${
                  isSelected ? 'ring-4 ring-blue-500 bg-blue-50/50 dark:bg-blue-900/20' : 'hover:border-blue-300/50'
                }`}
              >
                {isSelected && (
                  <div className={`absolute top-2 ${isRTL ? 'left-2' : 'right-2'} bg-blue-500 text-white rounded-full p-1 shadow-md z-10`}>
                    <CheckCircle size={20} />
                  </div>
                )}
                <div className="w-24 h-24 mb-4 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-700 shadow-inner flex items-center justify-center text-slate-400 text-xs text-center font-medium">
                  {product.image ? (
                    <img src={product.image || undefined} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="p-2">{t('no_image') || 'لا توجد صورة'}</span>
                  )}
                </div>
                <h3 className="font-bold text-slate-700 line-clamp-1 dark:text-white">{product.name}</h3>
                <p className="text-slate-500 text-sm mb-2">{product.stock} {t('in_stock') || 'في المخزن'}</p>
                <span className="mt-auto text-blue-600 font-bold text-lg dark:text-blue-400">
                  {settings.currency} {product.price.toFixed(2)}
                </span>
                {isSelected && (
                  <div className="mt-2 text-sm font-bold text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/50 px-3 py-1 rounded-full">
                    {cartItem.quantity} في السلة
                  </div>
                )}
              </MotionDiv>
            )})}
          </div>
        </div>

        {/* Cart Drawer Overlay */}
        <AnimatePresence>
          {isCartOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 no-print"
            />
          )}
        </AnimatePresence>

        {/* Cart Drawer */}
        <AnimatePresence>
          {isCartOpen && (
            <motion.div
              initial={{ x: isRTL ? '-100%' : '100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRTL ? '-100%' : '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`fixed top-0 bottom-0 ${isRTL ? 'left-0' : 'right-0'} w-full sm:w-96 z-50 flex flex-col glass-panel shadow-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl no-print`}
            >
              {!showSuccessPanel ? (
                <>
                  <div className="p-4 border-b border-white/30 bg-white/10 space-y-3">
                    <div className="flex justify-between items-center">
                      <h2 className="text-xl font-bold text-slate-700 dark:text-white flex items-center gap-2">
                        <ShoppingCart size={20} /> {t('current_order')}
                      </h2>
                      <button 
                        onClick={() => setIsCartOpen(false)}
                        className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition-colors"
                      >
                        <X size={20} />
                      </button>
                    </div>
                <button 
                  onClick={() => setIsCustomerModalOpen(true)}
                  className="w-full p-2 bg-white/50 dark:bg-slate-700/50 hover:bg-white/80 dark:hover:bg-slate-700 rounded-lg flex justify-between items-center text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors shadow-sm"
                >
                  <span className="flex items-center gap-2">
                    <User size={16} />
                    {selectedCustomer ? selectedCustomer.name : t('select_customer')}
                  </span>
                  <ChevronDown size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <AnimatePresence>
                  {cart.map(item => (
                    <MotionDiv
                      key={item.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="p-3 rounded-xl bg-white/40 dark:bg-slate-800/40 shadow-sm flex justify-between items-center group"
                    >
                      <div className="flex-1">
                        <h4 className="font-semibold text-slate-700 dark:text-slate-200">{item.name}</h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {settings.currency} {item.price.toFixed(2)} x {item.quantity} = {settings.currency} {(item.price * item.quantity).toFixed(2)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateQuantity(item.id, -1)} className="p-1.5 rounded-full bg-white dark:bg-slate-700 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-600 dark:text-slate-300 shadow-sm transition-colors">
                          <Minus size={12} />
                        </button>
                        
                        <input 
                          type="number" 
                          min="1"
                          value={item.quantity}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setQuantity(item.id, parseInt(e.target.value) || 1)}
                          className="w-12 text-center font-bold bg-transparent border-b border-slate-400 focus:border-blue-500 focus:outline-none text-slate-700 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />

                        <button onClick={() => updateQuantity(item.id, 1)} className="p-1.5 rounded-full bg-white dark:bg-slate-700 hover:bg-green-50 dark:hover:bg-green-900/30 text-slate-600 dark:text-slate-300 shadow-sm transition-colors">
                          <Plus size={12} />
                        </button>
                        
                        <button onClick={() => removeFromCart(item.id)} className="ml-2 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </MotionDiv>
                  ))}
                </AnimatePresence>
                {cart.length === 0 && (
                  <div className="text-center text-slate-400 mt-10">{t('cart_empty')}</div>
                )}
              </div>

              <div className="p-6 bg-white/20 dark:bg-slate-900/20 border-t border-white/40 dark:border-slate-700 backdrop-blur-md">
                <div className="mb-4">
                  <p className="text-xs font-bold text-slate-500 mb-2 uppercase">{t('payment_method')}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button 
                      onClick={() => handlePaymentMethodChange('cash')}
                      className={`py-2 rounded-xl flex flex-col items-center gap-1 border transition-all ${paymentMethod === 'cash' ? 'bg-blue-500 border-blue-500 text-white shadow-md' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    >
                      <Banknote size={18} />
                      <span className="text-xs font-medium">{t('cash')}</span>
                    </button>
                    <button 
                      onClick={() => handlePaymentMethodChange('card')}
                      className={`py-2 rounded-xl flex flex-col items-center gap-1 border transition-all ${paymentMethod === 'card' ? 'bg-blue-500 border-blue-500 text-white shadow-md' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    >
                      <CreditCard size={18} />
                      <span className="text-xs font-medium">{t('card')}</span>
                    </button>
                    <button 
                      onClick={() => handlePaymentMethodChange('credit')}
                      className={`py-2 rounded-xl flex flex-col items-center gap-1 border transition-all ${paymentMethod === 'credit' ? 'bg-amber-500 border-amber-500 text-white shadow-md' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    >
                      <Clock size={18} />
                      <span className="text-xs font-medium">{t('credit')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300 mb-4">
                  <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                     <span>{t('subtotal')}</span>
                     <span>{settings.currency} {totals.subtotal.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                     <span className="flex items-center gap-1"><Percent size={14} /> {t('discount')}</span>
                     <div className="relative w-24">
                        <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={discount === 0 ? '' : discount}
                            onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="w-full text-end p-1 rounded-lg bg-white/50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-600 focus:outline-none focus:border-blue-500 text-slate-700 dark:text-white"
                        />
                     </div>
                  </div>

                  <div className="flex justify-between text-lg font-bold text-slate-800 dark:text-white pt-2 border-t border-slate-300 dark:border-slate-700">
                    <span>{t('total')}</span>
                    <span>{settings.currency} {finalTotal.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={cart.length === 0}
                  className="w-full py-4 rounded-xl bg-blue-600 text-white font-bold shadow-lg hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                >
                  <Banknote /> {t('checkout')} {settings.currency} {finalTotal.toFixed(2)}
                </button>
              </div>
            </>
          ) : (
            <MotionDiv 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="h-full flex flex-col items-center justify-center p-8 space-y-6 text-center"
            >
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 dark:text-green-400 shadow-inner">
                <CheckCircle size={48} />
              </div>
              <h2 className="text-2xl font-bold text-slate-700 dark:text-white">{t('payment_success')}</h2>
              <p className="text-slate-500 dark:text-slate-400">{t('total')}: {settings.currency} {lastSale?.total.toFixed(2)}</p>
              
              <div className="w-full space-y-3 mt-4">
                <button 
                  onClick={handlePrint}
                  className="w-full py-3 bg-slate-700 dark:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-slate-800 dark:hover:bg-slate-900 shadow-lg"
                >
                  <Printer size={18} /> {t('print_receipt')}
                </button>
                
                <button 
                  onClick={exportToPDF}
                  className="w-full py-3 bg-red-500 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-red-600 shadow-lg"
                >
                  <FileText size={18} /> {t('download_pdf')}
                </button>

                <button 
                  onClick={exportToExcel}
                  className="w-full py-3 bg-emerald-500 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-emerald-600 shadow-lg"
                >
                  <FileSpreadsheet size={18} /> {t('export_excel')}
                </button>

                <button 
                  onClick={handleNewOrder}
                  className="w-full py-3 bg-white/50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-200 rounded-xl flex items-center justify-center gap-2 hover:bg-white dark:hover:bg-slate-700 shadow-md mt-6"
                >
                  <RotateCcw size={18} /> {t('new_order')}
                </button>
              </div>
            </MotionDiv>
          )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm no-print">
          <div className="glass-panel p-6 rounded-2xl w-full max-w-md m-4">
            <div className="flex justify-between items-center mb-4">
               <h3 className="text-lg font-bold text-slate-700 dark:text-white">{t('select_customer')}</h3>
               <button onClick={() => setIsCustomerModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600"><RotateCcw size={16} className="rotate-45" /></button>
            </div>
            
            <input 
              autoFocus
              placeholder={t('search_product').replace('product', 'customer')}
              className="w-full p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner mb-4 focus:outline-none dark:shadow-none dark:text-white"
              value={customerSearch}
              onChange={e => setCustomerSearch(e.target.value)}
            />

            <div className="max-h-64 overflow-y-auto space-y-2">
               {filteredCustomers.map(c => (
                 <button 
                   key={c.id}
                   onClick={() => handleSelectCustomer(c)}
                   className={`w-full p-3 rounded-xl text-start flex justify-between items-center transition-all ${selectedCustomer?.id === c.id ? 'bg-blue-500 text-white' : 'bg-white/50 dark:bg-slate-700/50 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'}`}
                 >
                   <div>
                     <div className="font-bold">{c.name}</div>
                     <div className={`text-xs ${selectedCustomer?.id === c.id ? 'text-blue-100' : 'text-slate-500'}`}>{c.phone}</div>
                   </div>
                   {selectedCustomer?.id === c.id && <CheckCircle size={16} />}
                 </button>
               ))}
            </div>
          </div>
        </div>
      )}

      {/* Print Templates */}
      <div className="hidden print-only" ref={receiptRef}>
        {lastSale && <Receipt sale={lastSale} settings={settings} />}
      </div>
    </>
  );
};
