import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit, Trash2, Eye, EyeOff, Search } from 'lucide-react';
import { User, UserRole } from '../types';
import { storage } from '../services/storage';
import { ConfirmModal } from '../components/ConfirmModal';

export const Employees: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [employees, setEmployees] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<User | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.CASHIER);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadEmployees();
  }, []);

  const loadEmployees = () => {
    setEmployees(storage.getUsers());
  };

  const handleOpenModal = (employee?: User) => {
    if (employee) {
      setEditingEmployee(employee);
      setName(employee.name);
      setUsername(employee.username);
      setPassword(employee.password || '');
      setRole(employee.role);
    } else {
      setEditingEmployee(null);
      setName('');
      setUsername('');
      setPassword('');
      setRole(UserRole.CASHIER);
    }
    setError('');
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingEmployee(null);
  };

  const handleSave = () => {
    if (!name || !username || !password) {
      setError(t('please_fill_all_fields') || 'Please fill all fields');
      return;
    }

    const existingUser = storage.getUser(username);
    if (existingUser && (!editingEmployee || existingUser.id !== editingEmployee.id)) {
      setError(t('username_exists') || 'Username already exists');
      return;
    }

    const newEmployee: User = {
      id: editingEmployee ? editingEmployee.id : Date.now().toString(),
      name,
      username,
      password,
      role
    };

    storage.saveUser(newEmployee);
    loadEmployees();
    handleCloseModal();
  };

  const handleDeleteClick = (id: string) => {
    setEmployeeToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (employeeToDelete) {
      storage.deleteUser(employeeToDelete);
      loadEmployees();
      setIsDeleteModalOpen(false);
      setEmployeeToDelete(null);
    }
  };

  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold text-slate-800 dark:text-white">{t('employees') || 'Employees'}</h1>
        
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <div className="absolute inset-y-0 left-0 rtl:left-auto rtl:right-0 pl-3 rtl:pr-3 flex items-center pointer-events-none">
              <Search size={18} className="text-slate-400" />
            </div>
            <input
              type="text"
              placeholder={t('search_employees') || 'Search employees...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2 rounded-xl border-none bg-white/50 dark:bg-slate-800/50 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.05)] focus:ring-2 focus:ring-blue-500 transition-all dark:text-white"
            />
          </div>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center space-x-2 rtl:space-x-reverse bg-blue-500 text-white px-4 py-2 rounded-xl shadow-[4px_4px_10px_rgba(59,130,246,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.3),-4px_-4px_10px_rgba(255,255,255,0.1)] hover:bg-blue-600 active:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.2)] transition-all whitespace-nowrap"
          >
            <Plus size={20} />
            <span className="hidden sm:inline">{t('add_employee') || 'Add Employee'}</span>
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
            <thead className="bg-[#d1d9e6] dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="p-4 font-semibold text-start">{t('employee_name')}</th>
                <th className="p-4 font-semibold text-start">{t('username')}</th>
                <th className="p-4 font-semibold text-start">{t('role') || 'Role'}</th>
                <th className="p-4 font-semibold text-end">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/50 text-start">
              {filteredEmployees.map((employee) => (
                <tr key={employee.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="p-4 text-slate-800 dark:text-slate-200 text-start">{employee.name}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-400 text-start">{employee.username}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-400 text-start">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      employee.role === UserRole.ADMIN 
                        ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {employee.role === UserRole.ADMIN ? (t('admin') || 'Admin') : (t('cashier') || 'Cashier')}
                    </span>
                  </td>
                  <td className="p-4 text-end">
                    <div className="flex justify-end space-x-2 rtl:space-x-reverse">
                      <button
                        onClick={() => handleOpenModal(employee)}
                        className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(employee.id)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        disabled={employees.length === 1} // Prevent deleting the last user
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    {t('no_data')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">
              {editingEmployee ? (t('edit_employee') || 'Edit Employee') : (t('add_employee') || 'Add Employee')}
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('employee_name')}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] dark:shadow-[inset_4px_4px_8px_rgba(0,0,0,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.05)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('username')}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] dark:shadow-[inset_4px_4px_8px_rgba(0,0,0,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.05)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('password')}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-3 pr-12 rtl:pr-3 rtl:pl-12 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] dark:shadow-[inset_4px_4px_8px_rgba(0,0,0,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.05)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-700 dark:text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 rtl:right-auto rtl:left-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('role') || 'Role'}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full p-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 border-none shadow-[inset_4px_4px_8px_rgba(163,177,198,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.8)] dark:shadow-[inset_4px_4px_8px_rgba(0,0,0,0.4),inset_-4px_-4px_8px_rgba(255,255,255,0.05)] focus:outline-none focus:ring-2 focus:ring-blue-300 text-slate-700 dark:text-slate-200"
                >
                  <option value={UserRole.ADMIN}>{t('admin') || 'Admin'}</option>
                  <option value={UserRole.CASHIER}>{t('cashier') || 'Cashier'}</option>
                </select>
              </div>

              {error && <p className="text-red-500 text-sm">{error}</p>}
            </div>

            <div className="flex space-x-4 rtl:space-x-reverse mt-8">
              <button
                onClick={handleCloseModal}
                className="flex-1 py-3 rounded-xl bg-[#e0e5ec] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold shadow-[4px_4px_10px_rgba(163,177,198,0.4),-4px_-4px_10px_rgba(255,255,255,0.8)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.3),-4px_-4px_10px_rgba(255,255,255,0.05)] hover:shadow-[inset_2px_2px_5px_rgba(163,177,198,0.4),inset_-2px_-2px_5px_rgba(255,255,255,0.8)] dark:hover:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4),inset_-2px_-2px_5px_rgba(255,255,255,0.05)] transition-all"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleSave}
                className="flex-1 py-3 rounded-xl bg-blue-500 text-white font-semibold shadow-[4px_4px_10px_rgba(59,130,246,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.3),-4px_-4px_10px_rgba(255,255,255,0.1)] hover:bg-blue-600 active:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.2)] transition-all"
              >
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title={t('delete_employee') || 'Delete Employee'}
        message={t('delete_employee_confirm') || 'Are you sure you want to delete this employee?'}
        onConfirm={handleConfirmDelete}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};
