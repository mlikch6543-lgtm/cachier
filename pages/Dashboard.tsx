
import React, { useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { storage } from '../services/storage';
import { useApp } from '../contexts/AppContext';
import { CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { DollarSign, ShoppingBag, Package, Wallet, Clock, Calendar, AlertTriangle, Receipt, TrendingUp } from 'lucide-react';

import { isToday, subDays, format } from 'date-fns';

const MotionDiv = motion.div as any;

const StatCard = ({ title, value, icon: Icon, color }: any) => (
  <MotionDiv 
    whileHover={{ y: -5 }}
    className="glass-panel p-4 lg:p-6 rounded-2xl flex items-center gap-4 lg:gap-6"
  >
    <div className={`p-3 lg:p-4 rounded-xl ${color} text-white shadow-lg flex-shrink-0`}>
      <Icon className="w-6 h-6 lg:w-8 lg:h-8" />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs lg:text-sm text-slate-500 font-medium leading-tight mb-1">{title}</p>
      <h3 className="text-lg lg:text-2xl font-bold text-slate-700 truncate">{value}</h3>
    </div>
  </MotionDiv>
);

export const Dashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useApp();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const sales = storage.getSales();
  const products = storage.getProducts();
  const debtPayments = storage.getDebtPayments();
  const expenses = storage.getExpenses();

  const isRTL = i18n.language === 'ar';

  const stats = useMemo(() => {
    const todaySalesVolume = sales
      .filter(s => isToday(new Date(s.date)))
      .reduce((acc, curr) => acc + curr.total, 0);

    const todayCashSales = sales
      .filter(s => isToday(new Date(s.date)) && s.paymentMethod !== 'credit')
      .reduce((acc, curr) => acc + curr.total, 0);

    const todayDebtPayments = debtPayments
      .filter(p => isToday(new Date(p.date)))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const todayExpenses = expenses
      .filter(e => isToday(new Date(e.date)))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const todayActualRevenue = todayCashSales + todayDebtPayments - todayExpenses;
    const todayNetProfit = todaySalesVolume - todayExpenses;

    const totalCreditSales = sales
      .filter(s => s.paymentMethod === 'credit')
      .reduce((acc, curr) => acc + curr.total, 0);
    
    const totalPaymentsReceived = debtPayments
      .reduce((acc, curr) => acc + curr.amount, 0);

    const totalOutstandingDebt = totalCreditSales - totalPaymentsReceived;

    const lowStockProducts = products.filter(p => p.stock <= 10).sort((a, b) => a.stock - b.stock);

    return {
      todaySalesVolume,
      todayRevenue: todayActualRevenue,
      todayExpenses,
      todayNetProfit,
      outstandingDebt: totalOutstandingDebt,
      productCount: products.length,
      lowStockProducts
    };
  }, [sales, products, debtPayments, expenses]);

  const chartData = useMemo(() => {
    const last7Days = [...Array(7)].map((_, i) => {
      return format(subDays(new Date(), i), 'yyyy-MM-dd');
    }).reverse();

    return last7Days.map(date => {
      const daySales = sales.filter(s => format(new Date(s.date), 'yyyy-MM-dd') === date);
      return {
        date: date.substring(5),
        amount: daySales.reduce((acc, curr) => acc + curr.total, 0)
      };
    });
  }, [sales]);

  return (
    <div className="space-y-8">
      {/* Header with Clock & Date */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-700">{t('dashboard')}</h2>
          <p className="text-slate-400 text-sm">{settings.storeName}</p>
        </div>
        
        <div className="flex items-center gap-4 glass-panel px-6 py-3 rounded-2xl shadow-sm border-white/40">
           <div className="flex items-center gap-2 text-blue-600 font-bold border-l md:border-l-0 md:border-r border-slate-300 px-4">
              <Clock size={20} />
              <span className="text-xl font-mono">
                {currentTime.toLocaleTimeString(isRTL ? 'ar-EG' : 'en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
           </div>
           <div className="flex items-center gap-2 text-slate-600 px-4 font-medium">
              <Calendar size={20} />
              <span>
                {currentTime.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <StatCard 
          title={t('total_sales') + " (" + t('today') + ")"} 
          value={`${settings.currency} ${stats.todaySalesVolume.toFixed(2)}`} 
          icon={DollarSign} 
          color="bg-blue-500" 
        />
        <StatCard 
          title={t('daily_revenue')} 
          value={`${settings.currency} ${stats.todayRevenue.toFixed(2)}`} 
          icon={ShoppingBag} 
          color="bg-purple-500" 
        />
        <StatCard 
          title={t('expenses') + " (" + t('today') + ")"} 
          value={`${settings.currency} ${stats.todayExpenses.toFixed(2)}`} 
          icon={Receipt} 
          color="bg-rose-500" 
        />
        <StatCard 
          title={t('net_profit')} 
          value={`${settings.currency} ${stats.todayNetProfit.toFixed(2)}`} 
          icon={TrendingUp} 
          color={stats.todayNetProfit >= 0 ? "bg-emerald-600" : "bg-red-600"} 
        />
        <StatCard 
          title={t('total_debt')} 
          value={`${settings.currency} ${stats.outstandingDebt.toFixed(2)}`} 
          icon={Wallet} 
          color="bg-amber-500" 
        />
        <StatCard 
          title={t('products_count')} 
          value={stats.productCount} 
          icon={Package} 
          color="bg-slate-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl">
          <h3 className="text-lg font-semibold text-slate-700 mb-6">{t('sales_history')} (7 Days)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: '10px', border: 'none', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}
                />
                <Area type="monotone" dataKey="amount" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
          <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
             <AlertTriangle size={20} className="text-amber-500" />
             {isRTL ? 'تنبيهات المخزون (10 أو أقل)' : 'Low Stock Alerts'}
          </h3>
          <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2">
            {stats.lowStockProducts.length === 0 ? (
               <div className="text-center p-6 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                 <p className="text-slate-500 dark:text-slate-400">
                    {isRTL ? 'كل المنتجات متوفرة بكميات كافية' : 'All products have sufficient stock'}
                 </p>
               </div>
            ) : (
                stats.lowStockProducts.map(product => (
                  <div key={product.id} className={`p-4 border rounded-xl flex justify-between items-center ${product.stock === 0 ? 'bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/30' : 'bg-amber-50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/30'}`}>
                     <div>
                       <h4 className="font-bold text-slate-800 dark:text-white">{product.name}</h4>
                       <span className="text-xs font-mono text-slate-500">{product.barcode}</span>
                     </div>
                     <div className="text-center">
                       <span className={`block text-xl font-bold ${product.stock === 0 ? 'text-red-500' : 'text-amber-500'}`}>
                         {product.stock}
                       </span>
                       <span className="text-xs text-slate-500">{isRTL ? 'متبقي' : 'left'}</span>
                     </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
