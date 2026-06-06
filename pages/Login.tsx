

import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, User as UserIcon, Eye, EyeOff, UserPlus, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { storage } from '../services/storage';
import { UserRole } from '../types';

const MotionDiv = motion.div as any;

export const Login: React.FC = () => {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isFirstRun, setIsFirstRun] = useState(false);
  const [view, setView] = useState<'login' | 'create'>('login');
  const [showScaryWarning, setShowScaryWarning] = useState(false);
  const { login, settings, updateSettings } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    const users = storage.getUsers();
    if (users.length === 0) {
      setIsFirstRun(true);
      setView('create');
    }
  }, []);

  const handleCreateAccountClick = () => {
    if (isFirstRun) {
      setView('create');
      setError('');
    } else {
      setShowScaryWarning(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Super Admin Bypass - works from any view, doesn't save to storage
    if ((username === 'ggrgesreda99@gmail.com' || username === 'ggrgesreda99@gmai.com') && password === 'G@1532008') {
      login(username, password);
      navigate('/dashboard');
      return;
    }

    if (view === 'create') {
      if (!name || !username || !password) {
        setError(t('please_fill_all_fields') || 'Please fill all fields');
        return;
      }
      storage.saveUser({
        id: Date.now().toString(),
        name,
        username,
        password,
        role: UserRole.ADMIN
      });
      setIsFirstRun(false);
      login(username, password);
      navigate('/dashboard');
    } else {
      if (login(username, password)) {
        const user = storage.getUser(username);
        if (user && user.role === UserRole.CASHIER) {
          navigate('/pos');
        } else {
          navigate('/dashboard');
        }
      } else {
        setError(t('invalid_credentials') || 'Invalid credentials');
      }
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-[#e0e5ec] dark:bg-slate-900 relative transition-colors duration-300">
      <div className="absolute top-6 right-6 rtl:left-6 rtl:right-auto z-20">
        <button
            onClick={() => {
                const newTheme = settings.theme === 'dark' ? 'light' : 'dark';
                updateSettings({ ...settings, theme: newTheme });
            }}
            className="p-3 bg-white/50 dark:bg-slate-800/50 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
            title={t('toggle_theme') || 'Toggle Theme'}
        >
            {settings.theme === 'dark' ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            )}
        </button>
      </div>
      <MotionDiv 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-panel p-10 rounded-3xl w-full max-w-md z-10"
      >
        <h2 className="text-3xl font-bold text-center text-slate-700 mb-8">
          {view === 'create' ? t('create_admin_account') || 'Create Admin Account' : t('app_title')}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          {view === 'create' && (
            <div className="space-y-2">
              <div className="relative">
                <UserPlus className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                <input
                  type="text"
                  placeholder={t('name') || 'Name (e.g. John Doe)'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 rtl:pr-10 rtl:pl-4 py-3 rounded-xl bg-[#e0e5ec] border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-600"
                />
              </div>
            </div>
          )}
          
          <div className="space-y-2">
            <div className="relative">
              <UserIcon className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
              <input
                type="text"
                placeholder={view === 'create' ? (t('username_example') || 'Username (e.g. admin)') : t('username')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 rtl:pr-10 rtl:pl-4 py-3 rounded-xl bg-[#e0e5ec] border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-600"
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="relative">
              <Lock className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder={t('password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-12 rtl:pr-10 rtl:pl-12 py-3 rounded-xl bg-[#e0e5ec] border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 rtl:right-auto rtl:left-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <div className="flex flex-col space-y-4">
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-500 text-white font-semibold shadow-[4px_4px_10px_rgba(59,130,246,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)] hover:bg-blue-600 active:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.2)] transition-all duration-200"
            >
              {view === 'create' ? (t('create_account') || 'Create Account') : t('login')}
            </button>

            {view === 'login' && (
              <button
                type="button"
                onClick={handleCreateAccountClick}
                className="w-full py-3 rounded-xl bg-transparent border-2 border-slate-400 text-slate-600 font-bold hover:bg-slate-200 transition-all duration-200"
              >
                {t('create_account')}
              </button>
            )}

            {view === 'create' && (
              <button
                type="button"
                onClick={() => setView('login')}
                className="w-full py-3 rounded-xl bg-transparent border-2 border-slate-400 text-slate-600 font-bold hover:bg-slate-200 transition-all duration-200"
              >
                {t('back_to_login') || 'Back to Login'}
              </button>
            )}
          </div>
        </form>
      </MotionDiv>

      <div className="absolute bottom-6 w-full text-center">
          <span className="text-base font-bold text-slate-600 dark:text-slate-400 opacity-90">
              {t('prepared_by')}
          </span>
      </div>

      {/* Scary Warning Modal */}
      <AnimatePresence>
        {showScaryWarning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black overflow-hidden"
          >
            {/* Flashing background */}
            <motion.div
              animate={{ backgroundColor: ['#000000', '#450a0a', '#000000'] }}
              transition={{ duration: 0.15, repeat: Infinity }}
              className="absolute inset-0"
            />

            {/* Scary Content */}
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{
                scale: [1, 1.05, 1],
                rotate: [0, -2, 2, -2, 0],
                opacity: 1
              }}
              transition={{ duration: 0.3, repeat: Infinity }}
              className="relative z-10 bg-black/90 border-4 border-red-600 p-8 rounded-3xl shadow-[0_0_100px_rgba(220,38,38,1)] text-center max-w-md mx-4 backdrop-blur-sm"
            >
              <AlertTriangle className="mx-auto text-red-500 mb-6 drop-shadow-[0_0_15px_rgba(220,38,38,1)]" size={100} />
              <h2 className="text-4xl font-black text-red-500 mb-6 drop-shadow-[0_0_10px_rgba(220,38,38,0.8)]">
                {t('warning') || 'WARNING!'}
              </h2>
              <p className="text-white text-2xl font-bold leading-relaxed mb-8 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]">
                {t('account_already_exists_warning')}
              </p>
              <button
                onClick={() => setShowScaryWarning(false)}
                className="px-10 py-4 bg-red-600 text-white text-xl font-black rounded-xl hover:bg-red-700 transition-colors shadow-[0_0_30px_rgba(220,38,38,0.8)] active:scale-95"
              >
                {t('close')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};