
import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './contexts/AppContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { POS } from './pages/POS';
import { SettingsPage } from './pages/Settings';
import { ProductsPage } from './pages/Products';
import { CustomersPage } from './pages/Customers';
import { SalesHistory } from './pages/SalesHistory';
import { Returns } from './pages/Returns';
import { ValidityPage } from './pages/Validity';
import { Employees } from './pages/Employees';
import { Inventory } from './pages/Inventory';
import Expenses from './pages/Expenses';
import { Reports } from './pages/Reports';

const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const { user } = useApp();
  if (!user) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const AdminRoute = ({ children }: { children?: React.ReactNode }) => {
  const { user } = useApp();
  if (!user || user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

function AppRoutes() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route path="dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
          <Route path="pos" element={<POS />} />
          <Route path="sales-history" element={<AdminRoute><SalesHistory /></AdminRoute>} />
          <Route path="returns" element={<Returns />} />
          <Route path="customers" element={<AdminRoute><CustomersPage /></AdminRoute>} />
          <Route path="settings" element={<AdminRoute><SettingsPage /></AdminRoute>} />
          <Route path="products" element={<AdminRoute><ProductsPage /></AdminRoute>} />
          <Route path="inventory" element={<AdminRoute><Inventory /></AdminRoute>} />
          <Route path="expenses" element={<AdminRoute><Expenses /></AdminRoute>} />
          <Route path="reports" element={<AdminRoute><Reports /></AdminRoute>} />
          <Route path="validity" element={<ValidityPage />} />
          <Route path="employees" element={<AdminRoute><Employees /></AdminRoute>} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}
