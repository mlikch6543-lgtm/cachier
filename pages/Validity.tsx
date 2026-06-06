
import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { storage } from '../services/storage';
import { useTranslation } from 'react-i18next';
import { Calendar, AlertTriangle, CheckCircle, Clock, FileSpreadsheet, Edit, X, Save, Upload, Tag, Barcode, DollarSign, Package, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
// @ts-ignore
import * as XLSX from 'xlsx';

const MotionDiv = motion.div as any;

export const ValidityPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings, user } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<any>({});
  
  const isRTL = i18n.language === 'ar';

  const loadProducts = () => {
    const allProducts = storage.getProducts();
    const sorted = allProducts
      .filter(p => p.expiryDate)
      .sort((a, b) => {
        const dateA = new Date(a.expiryDate!).getTime();
        const dateB = new Date(b.expiryDate!).getTime();
        return dateA - dateB;
      });
    
    const withoutDates = allProducts.filter(p => !p.expiryDate);
    setProducts([...sorted, ...withoutDates]);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleOpenModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      ...product,
      price: product.price.toString(),
      stock: product.stock.toString(),
      productionDate: product.productionDate || '',
      expiryDate: product.expiryDate || ''
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.price !== '' && editingProduct) {
      const productToSave = {
        ...formData,
        price: parseFloat(formData.price) || 0,
        stock: parseInt(formData.stock) || 0,
        id: editingProduct.id
      } as Product;
      
      storage.saveProduct(productToSave);
      loadProducts();
      setIsModalOpen(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev: any) => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const getDaysLeft = (dateStr?: string) => {
    if (!dateStr) return null;
    const expiry = new Date(dateStr);
    const today = new Date();
    today.setHours(0,0,0,0);
    const diff = expiry.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const getStatus = (days: number | null) => {
    if (days === null) return { color: 'text-slate-300', icon: Clock, label: '-' };
    if (days < 0) return { color: 'text-red-500', icon: AlertTriangle, label: t('expired'), bg: 'bg-red-100 dark:bg-red-900/30' };
    if (days <= 30) return { color: 'text-amber-600', icon: AlertTriangle, label: t('expiring_soon'), bg: 'bg-amber-100 dark:bg-amber-900/30' };
    return { color: 'text-emerald-500', icon: CheckCircle, label: t('safe'), bg: 'bg-emerald-100 dark:bg-emerald-900/30' };
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.barcode.includes(searchTerm)
  );

  const handleExport = () => {
    const data = filteredProducts.map(p => {
      const days = getDaysLeft(p.expiryDate);
      return {
        [t('name')]: p.name,
        [t('barcode')]: p.barcode,
        [t('production_date')]: p.productionDate || '',
        [t('expiry_date')]: p.expiryDate || '',
        [t('days_left')]: days !== null ? days : 'N/A'
      };
    });
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "ValidityReport");
    XLSX.writeFile(workbook, "Validity_Report.xlsx");
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-700 dark:text-slate-100">{t('validity')}</h2>
          <p className="text-slate-400 text-sm">{t('validity_report')}</p>
        </div>
        
        <div className="flex w-full md:w-auto gap-3 items-center">
          <div className="relative flex-1 md:w-64">
            <Search className={`absolute top-1/2 transform -translate-y-1/2 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} size={18} />
            <input
              type="text"
              placeholder={t('search_product')}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full py-2.5 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-inner focus:outline-none dark:shadow-none text-slate-700 dark:text-slate-100 transition-colors placeholder-slate-400"
              style={{ paddingLeft: isRTL ? '1rem' : '2.5rem', paddingRight: isRTL ? '2.5rem' : '1rem' }}
            />
          </div>
          
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 transition-all active:scale-95 whitespace-nowrap"
          >
            <FileSpreadsheet size={18} /> {t('export_excel')}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto glass-panel p-2 rounded-2xl shadow-inner border-white/40 dark:border-slate-700">
        <table className="w-full text-right border-collapse" dir={isRTL ? 'rtl' : 'ltr'}>
          <thead className="bg-white/40 dark:bg-slate-800/40 sticky top-0 backdrop-blur-sm z-10 border-b border-white/50 dark:border-slate-700">
            <tr>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200">{t('name')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200">{t('production_date')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200">{t('expiry_date')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200">{t('days_left')}</th>
              {user?.role === 'admin' && (
                <th className="p-4 font-semibold text-slate-600 dark:text-slate-200">{t('actions')}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700">
            {filteredProducts.map(product => {
              const daysLeft = getDaysLeft(product.expiryDate);
              const status = getStatus(daysLeft);
              const StatusIcon = status.icon;

              return (
                <tr key={product.id} className="hover:bg-white/30 dark:hover:bg-white/5 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-white dark:bg-slate-700 shadow-sm border border-white/50 dark:border-slate-600">
                        <img src={product.image || undefined} className="w-full h-full object-cover" />
                      </div>
                      <div>
                         <div className="font-bold text-slate-700 dark:text-slate-100">{product.name}</div>
                         <div className="text-xs text-slate-400">{product.barcode}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-slate-600 dark:text-slate-300 text-sm font-medium">
                    {product.productionDate ? new Date(product.productionDate).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : '-'}
                  </td>
                  <td className="p-4 text-slate-800 dark:text-slate-200 font-bold">
                    {product.expiryDate ? (
                        <span className={daysLeft !== null && daysLeft < 0 ? 'text-red-500' : daysLeft !== null && daysLeft < 30 ? 'text-amber-500' : ''}>
                            {new Date(product.expiryDate).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}
                        </span>
                    ) : '-'}
                  </td>
                  <td className="p-4">
                    {daysLeft !== null ? (
                      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-bold ${status.bg} ${status.color}`}>
                        <StatusIcon size={14} />
                        {daysLeft < 0 ? t('expired') : `${daysLeft} ${t('days_left')}`}
                      </div>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-600">-</span>
                    )}
                  </td>
                  {user?.role === 'admin' && (
                    <td className="p-4">
                       <button 
                        onClick={() => handleOpenModal(product)}
                        className="p-2 text-blue-500 hover:scale-110 transition-transform bg-white/50 dark:bg-slate-700/50 rounded-lg shadow-sm"
                       >
                          <Edit size={18} />
                       </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={user?.role === 'admin' ? 5 : 4} className="p-8 text-center text-slate-400 dark:text-slate-500 font-medium">
                  {t('no_debt')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <MotionDiv 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass-panel p-6 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-slate-700 dark:text-white">{t('edit')} {formData.name}</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-500 rounded-full transition-colors"><X size={20} /></button>
              </div>
              
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex justify-center mb-6">
                   <div className="relative group w-32 h-32">
                      <div className="w-full h-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 shadow-inner border-4 border-white/50 dark:border-slate-600">
                          <img src={formData.image || 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                      <label className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer rounded-xl">
                          <Upload size={24} />
                          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                      </label>
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><Tag size={14}/> {t('name')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} required />
                  </div>
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><Barcode size={14}/> {t('barcode')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" value={formData.barcode || ''} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><DollarSign size={14}/> {t('price')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" type="number" step="0.01" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><Package size={14}/> {t('stock')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" type="number" value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><Calendar size={14}/> {t('production_date')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" type="date" value={formData.productionDate || ''} onChange={e => setFormData({...formData, productionDate: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                     <label className="text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1"><AlertTriangle size={14}/> {t('expiry_date')}</label>
                     <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" type="date" value={formData.expiryDate || ''} onChange={e => setFormData({...formData, expiryDate: e.target.value})} />
                  </div>
                </div>
                
                <div className="flex gap-3 mt-6">
                  <button type="submit" className="flex-1 py-3 bg-blue-500 text-white rounded-xl font-bold shadow-lg hover:bg-blue-600 flex items-center justify-center gap-2 transition-all active:scale-95">
                    <Save size={18} /> {t('save')}
                  </button>
                </div>
              </form>
            </MotionDiv>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
