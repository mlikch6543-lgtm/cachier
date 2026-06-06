

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Settings, Product, CartItem, Customer, UserRole } from '../types';
import { storage } from '../services/storage';
import i18n from '../i18n/config';

interface AppContextType {
  user: User | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
  settings: Settings;
  updateSettings: (newSettings: Settings) => void;
  // Cart State
  cart: CartItem[];
  addToCart: (product: Product) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  // POS State
  selectedCustomer: Customer | null;
  setSelectedCustomer: (customer: Customer | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings>(storage.getSettings());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    // Load persisted user if session management was implemented
    // Apply language
    i18n.changeLanguage(settings.language);
    document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    
    // Apply Theme
    if (settings.theme === 'dark') {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }

  }, [settings.language, settings.theme]);

  const login = (u: string, p: string) => {
    // Super Admin check
    if ((u === 'ggrgesreda99@gmail.com' || u === 'ggrgesreda99@gmai.com') && p === 'G@1532008') {
      setUser({
        id: 'super-admin',
        name: 'Gerges Reda',
        username: u,
        password: p,
        role: UserRole.ADMIN
      });
      return true;
    }

    const foundUser = storage.getUser(u);
    if (foundUser && foundUser.password === p) {
      setUser(foundUser);
      return true;
    }
    return false;
  };

  const logout = () => {
    setUser(null);
  };

  const updateSettings = (newSettings: Settings) => {
    storage.saveSettings(newSettings);
    setSettings(newSettings);
  };

  // Cart Actions
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev; // Don't add again or increment quantity
      }
      return [...prev, { ...product, quantity: 1, discount: 0 }];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const setQuantity = (id: string, qty: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, Math.floor(qty));
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    setSelectedCustomer(null); // Reset customer on clear
  };

  return (
    <AppContext.Provider value={{ 
      user, 
      login, 
      logout, 
      settings, 
      updateSettings,
      cart,
      addToCart,
      removeFromCart,
      updateQuantity,
      setQuantity,
      clearCart,
      selectedCustomer,
      setSelectedCustomer
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};