
import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { storage } from '../services/storage';
import { useTranslation } from 'react-i18next';
import { Plus, Edit, Trash, X, Save, Upload, ShoppingCart, AlertTriangle, FileSpreadsheet, Tag, Barcode, DollarSign, Package, Calendar, Search, ScanBarcode } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { DraggableScanner } from '../components/DraggableScanner';
import { ConfirmModal } from '../components/ConfirmModal';
// @ts-ignore
import * as XLSX from 'xlsx';

const MotionDiv = motion.div as any;

export const ProductsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { addToCart, settings } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<any>({});

  const isRTL = i18n.language === 'ar';

  useEffect(() => {
    setProducts(storage.getProducts());
  }, []);

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        ...product,
        price: product.price.toString(),
        cost: product.cost?.toString() || '0',
        stock: product.stock.toString(),
        productionDate: product.productionDate || '',
        expiryDate: product.expiryDate || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        barcode: '',
        price: '',
        cost: '',
        stock: '',
        image: '',
        productionDate: '',
        expiryDate: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setProductToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (productToDelete) {
      storage.deleteProduct(productToDelete);
      setProducts(storage.getProducts());
      setProductToDelete(null);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.price !== '') {
      const productToSave = {
        ...formData,
        price: parseFloat(formData.price) || 0,
        cost: parseFloat(formData.cost) || 0,
        stock: parseInt(formData.stock) || 0,
        image: formData.image || '',
        id: editingProduct ? editingProduct.id : Date.now().toString()
      } as Product;
      
      storage.saveProduct(productToSave);
      setProducts(storage.getProducts());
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

  const handleAddToCart = (product: Product) => {
    addToCart(product);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1000);
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.barcode.includes(searchTerm)
  );

  const handleExport = () => {
    const data = filteredProducts.map(p => ({
      ID: p.id,
      Name: p.name,
      Barcode: p.barcode,
      Price: p.price,
      Stock: p.stock,
      Production: p.productionDate || 'N/A',
      Expiry: p.expiryDate || 'N/A'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Products");
    XLSX.writeFile(workbook, "Products.xlsx");
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-700 dark:text-slate-100">{t('products')}</h2>
          <p className="text-slate-400 text-sm">{t('products_count')}: {products.length}</p>
        </div>

        <div className="flex flex-wrap w-full md:w-auto gap-3 items-center">
          <div className="relative flex-1 md:w-64 min-w-[200px]">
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

          <div className="flex gap-2 w-full sm:w-auto">
            <button
              onClick={handleExport}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 transition-all active:scale-95 whitespace-nowrap"
            >
              <FileSpreadsheet size={18} /> {t('export_excel')}
            </button>
            <button
              onClick={() => handleOpenModal()}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500 text-white shadow-lg hover:bg-blue-600 transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus size={18} /> {t('add_product')}
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-2xl shadow-inner bg-[#e0e5ec]/50 dark:bg-slate-900/50 p-1">
        <table className="w-full text-start border-collapse" dir={isRTL ? 'rtl' : 'ltr'}>
          <thead className="bg-white/40 dark:bg-slate-800/40 sticky top-0 backdrop-blur-sm z-10 border-b border-white/50 dark:border-slate-700">
            <tr>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('image') || 'Image'}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('name')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('barcode')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('price')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('stock')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-start">{t('expiry_date')}</th>
              <th className="p-4 font-semibold text-slate-600 dark:text-slate-200 text-end">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700">
            {filteredProducts.map(product => (
              <tr key={product.id} className="hover:bg-white/30 dark:hover:bg-white/5 transition-colors">
                <td className="p-4 text-start">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-700 shadow-sm border border-slate-200 dark:border-slate-600 flex items-center justify-center text-[10px] text-slate-400 text-center leading-tight">
                    {product.image ? (
                        <img src={product.image || undefined} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                        <span className="p-1">{t('no_image') || 'لا توجد صورة'}</span>
                    )}
                  </div>
                </td>
                <td className="p-4 font-medium text-slate-700 dark:text-slate-100 text-start">{product.name}</td>
                <td className="p-4 text-slate-500 dark:text-slate-400 text-start">{product.barcode}</td>
                <td className="p-4 text-slate-700 dark:text-slate-100 font-bold text-start">{settings.currency} {product.price.toFixed(2)}</td>
                <td className="p-4 text-start">
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${product.stock < 10 ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'}`}>
                    {product.stock}
                  </span>
                </td>
                <td className="p-4 text-start">
                  <div className="text-sm text-slate-600 dark:text-slate-400 flex flex-col">
                    {product.expiryDate ? (
                      <span className="font-medium text-slate-700 dark:text-slate-200">{new Date(product.expiryDate).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}</span>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-600">-</span>
                    )}
                  </div>
                </td>
                <td className="p-4 text-end">
                  <div className="flex justify-end items-center gap-1">
                    <button onClick={() => handleAddToCart(product)} className={`p-2 rounded-lg transition-all ${addedId === product.id ? 'bg-green-500 text-white scale-110 shadow-lg' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'}`} title={t('pos')}>
                      <ShoppingCart size={16} />
                    </button>
                    <button onClick={() => handleOpenModal(product)} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg mx-1" title={t('edit')}>
                      <Edit size={16} />
                    </button>
                    <button onClick={() => handleDeleteClick(product.id)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg mx-1" title={t('delete')}>
                      <Trash size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400 dark:text-slate-500 font-medium">
                  {t('no_products') || 'لا توجد منتجات'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <MotionDiv initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-panel p-6 rounded-2xl w-full max-w-xl m-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-700 dark:text-white">{editingProduct ? t('edit') : t('add_product')}</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-500 rounded-full transition-colors"><X size={20} /></button>
            </div>
            
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex justify-center mb-6">
                 <div className="relative group w-32 h-32">
                    <div className="w-full h-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-700 shadow-inner border-4 border-white/50 dark:border-slate-600 flex items-center justify-center text-slate-400 text-sm text-center font-medium">
                        {formData.image ? (
                            <img src={formData.image || undefined} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                            <span className="p-2">{t('no_image') || 'لا توجد صورة'}</span>
                        )}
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
                   <div className="relative">
                      <input className="p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 shadow-inner focus:outline-none w-full text-slate-700 dark:text-white" value={formData.barcode || ''} onChange={e => setFormData({...formData, barcode: e.target.value})} />
                      <button 
                        type="button"
                        onClick={() => setShowScanner(true)}
                        className={`absolute top-1/2 transform -translate-y-1/2 p-2 rounded-lg bg-blue-500 text-white shadow-md hover:bg-blue-600 active:scale-95 transition-all ${isRTL ? 'left-2' : 'right-2'}`}
                      >
                        <ScanBarcode size={16} />
                      </button>
                   </div>
                </div>
              </div>

              {showScanner && (
                <div className="fixed inset-0 z-[60] pointer-events-none">
                  <div className="pointer-events-auto">
                    <DraggableScanner 
                      title={t('scan_product_barcode') || 'Scan Product Barcode'}
                      onClose={() => setShowScanner(false)} 
                      onScan={(code) => {
                        setFormData({...formData, barcode: code});
                        setShowScanner(false);
                      }} 
                    />
                  </div>
                </div>
              )}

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

      <ConfirmModal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} onConfirm={confirmDelete} />
    </div>
  );
};
