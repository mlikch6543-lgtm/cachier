
import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Package, Settings, LogOut, Users, History, ChevronLeft, ChevronRight, Menu, CalendarCheck, RotateCcw, Receipt, FileText } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';

const MotionAside = motion.aside as any;
const MotionDiv = motion.div as any;

const SidebarItem = ({ to, icon: Icon, label }: { to: string, icon: any, label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex items-center p-3 mb-3 rounded-xl transition-all duration-300 ${
        isActive
          ? 'bg-white/40 shadow-[4px_4px_10px_rgba(163,177,198,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)] text-blue-600 font-semibold'
          : 'text-slate-500 hover:bg-white/20'
      }`
    }
  >
    <Icon size={20} className="mx-2" />
    <span>{label}</span>
  </NavLink>
);

export const Layout: React.FC = () => {
  const { user, logout, settings, updateSettings } = useApp();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isRTL = settings.language === 'ar';

  if (!user) return null;

  return (
    <div className="flex h-screen w-full p-4 gap-4 overflow-hidden bg-[#e0e5ec] dark:bg-slate-900 transition-colors duration-300 relative">
      
      {/* Sidebar - Hidden when printing */}
      <AnimatePresence mode="wait">
        {isSidebarVisible && (
          <MotionAside 
            key="sidebar"
            initial={{ x: isRTL ? 300 : -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: isRTL ? 300 : -300, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="w-64 glass-panel rounded-3xl p-6 flex flex-col justify-between no-print z-20"
          >
            <div className="flex flex-col h-full overflow-hidden">
              <div className="mb-8 flex justify-between items-center shrink-0">
                <div className="text-right">
                    <h1 className="text-2xl font-bold text-slate-700 dark:text-slate-200">{t('app_title')}</h1>
                </div>
                <button 
                    onClick={() => setIsSidebarVisible(false)}
                    className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-slate-400 transition-colors"
                >
                    {isRTL ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto pr-2 pb-4 custom-scrollbar">
                {user.role === 'admin' ? (
                  <>
                    <SidebarItem to="/dashboard" icon={LayoutDashboard} label={t('dashboard')} />
                    <SidebarItem to="/pos" icon={ShoppingCart} label={t('pos')} />
                    <SidebarItem to="/sales-history" icon={History} label={t('sales_history')} />
                    <SidebarItem to="/returns" icon={RotateCcw} label={t('returns_exchanges') || 'الاستبدال والاسترجاع'} />
                    <SidebarItem to="/products" icon={Package} label={t('products')} />
                    <SidebarItem to="/inventory" icon={Package} label={t('inventory') || (settings.language === 'ar' ? 'المخزن' : 'Inventory')} />
                    <SidebarItem to="/expenses" icon={Receipt} label={t('expenses')} />
                    <SidebarItem to="/reports" icon={FileText} label={t('reports')} />
                    <SidebarItem to="/validity" icon={CalendarCheck} label={t('validity')} />
                    <SidebarItem to="/customers" icon={Users} label={t('customers')} />
                    <SidebarItem to="/employees" icon={Users} label={t('employees') || 'Employees'} />
                    <SidebarItem to="/settings" icon={Settings} label={t('settings')} />
                  </>
                ) : (
                  <>
                    <SidebarItem to="/pos" icon={ShoppingCart} label={t('pos')} />
                    <SidebarItem to="/returns" icon={RotateCcw} label={t('returns_exchanges') || 'الاستبدال والاسترجاع'} />
                    <SidebarItem to="/validity" icon={CalendarCheck} label={t('validity')} />
                  </>
                )}
              </nav>
            </div>
          </MotionAside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <MotionDiv 
        layout
        className="flex-1 glass-panel rounded-3xl overflow-hidden relative flex flex-col transition-all duration-300"
      >
        {/* Top Header */}
        <div className="h-16 border-b border-white/20 dark:border-slate-700/50 flex items-center justify-between px-6 no-print bg-white/30 dark:bg-slate-800/30 backdrop-blur-sm z-20">
            <div className="flex items-center gap-4">
                {!isSidebarVisible && (
                    <button 
                        onClick={() => setIsSidebarVisible(true)}
                        className="p-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-md rounded-xl shadow-sm text-blue-600 dark:text-blue-400 hover:scale-105 transition-all"
                    >
                        <Menu size={20} />
                    </button>
                )}
                <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
                    {t('welcome')}, {user.name}
                </h2>
            </div>
            
            <div className="flex items-center gap-3">
                <button
                    onClick={() => updateSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                    className="p-2 bg-white/50 dark:bg-slate-800/50 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                    title={settings.theme === 'dark' ? t('mode_light') || 'Light Mode' : t('mode_dark') || 'Dark Mode'}
                >
                    {settings.theme === 'dark' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
                    )}
                </button>
                <button 
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                    title={t('logout') || 'Logout'}
                >
                    <LogOut size={18} />
                    <span className="font-medium">{t('logout')}</span>
                </button>
            </div>
        </div>

        <div className="flex-1 w-full overflow-auto p-6 pb-12">
          <Outlet />
        </div>
        
        <div className="absolute bottom-1 w-full text-center pointer-events-none p-2 no-print">
            <span className="text-sm font-bold text-slate-500 dark:text-slate-400 opacity-90">
                {t('prepared_by')}
            </span>
        </div>
      </MotionDiv>
    </div>
  );
};
