import React, { useState, useMemo, useEffect } from "react";
import { Package, Plus, Save, History, Search, Calendar, FileText, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Product, StockMovement, ProductUnit } from "../types";
import { storage } from "../services/storage";

export const Inventory: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === "ar";
  
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  
  useEffect(() => {
    setProducts(storage.getProducts());
  }, []);

  const updateProduct = (updatedProduct: Product) => {
    storage.saveProduct(updatedProduct);
    setProducts(storage.getProducts());
  };

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedMovement, setSelectedMovement] = useState<StockMovement | null>(null);

  // Stock Import State
  const [unitName, setUnitName] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [multiplier, setMultiplier] = useState<number | "">("");

  const filteredProducts = useMemo(() => {
    if (!searchTerm) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.barcode.includes(searchTerm),
      )
      .slice(0, 10);
  }, [products, searchTerm]);

  const handleAddStock = () => {
    if (!selectedProduct || !unitName || quantity === "" || multiplier === "")
      return;

    const qty = Number(quantity);
    const mlt = Number(multiplier);
    const totalPieces = qty * mlt;

    if (totalPieces <= 0) return;

    // Update product stock and optionally add the unit if it doesn't exist
    const currentUnits = selectedProduct.units || [];
    let updatedUnits = [...currentUnits];

    // Check if unit already exists with same name
    const existingUnitIndex = updatedUnits.findIndex(
      (u) => u.name === unitName,
    );
    if (existingUnitIndex === -1 && mlt > 1) {
      // Maybe only add if multiplier > 1 or it's a custom unit
      updatedUnits.push({
        name: unitName,
        multiplier: mlt,
      });
    } else if (
      existingUnitIndex !== -1 &&
      updatedUnits[existingUnitIndex].multiplier !== mlt
    ) {
      // Update multiplier just in case? Or leave it. Let's leave existing units alone if name matches.
    }

    const updatedProduct = {
      ...selectedProduct,
      stock: selectedProduct.stock + totalPieces,
      units: updatedUnits,
    };

    // Create stock movement
    const movement: StockMovement = {
      id: Date.now().toString(),
      productId: selectedProduct.id,
      type: "in",
      quantity: totalPieces,
      unitName,
      unitQuantity: qty,
      unitMultiplier: mlt,
      previousStock: selectedProduct.stock,
      date: new Date().toISOString(),
      note: isRTL ? `تم استيراد ${qty} ${unitName} (${mlt} قطعة لكل وحدة)` : `Imported ${qty} ${unitName} (${mlt} pieces each)`
    };

    storage.addStockMovement(movement);
    updateProduct(updatedProduct);

    // Reset form
    setSelectedProduct(null);
    setSearchTerm("");
    setUnitName("");
    setQuantity("");
    setMultiplier("");

    alert(
      isRTL
        ? `تم الإضافة بنجاح! الإجمالي: ${totalPieces} قطعة`
        : `Added successfully! Total: ${totalPieces} pieces`,
    );
  };

  const selectSuggestedUnit = (unit: ProductUnit) => {
    setUnitName(unit.name);
    setMultiplier(unit.multiplier);
  };

  const allMovements = storage.getStockMovements();
  const groupedMovements = allMovements.reduce((acc, m) => {
    const dateStr = new Date(m.date).toISOString().split('T')[0];
    if (!acc[dateStr]) {
      acc[dateStr] = [];
    }
    acc[dateStr].push(m);
    return acc;
  }, {} as Record<string, StockMovement[]>);

  const todayStr = new Date().toISOString().split('T')[0];
  const currentYear = todayStr.split('-')[0];
  const currentMonth = todayStr.split('-')[1];

  const folderDates = Object.keys(groupedMovements)
    .filter(date => date !== todayStr)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    
  const currentMonthDays: string[] = [];
  const currentYearMonths: string[] = [];
  const hierarchicalFolders: Record<string, Record<string, string[]>> = {};

  folderDates.forEach(date => {
      const [year, month, day] = date.split('-');
      if (year === currentYear) {
          if (month === currentMonth) {
              currentMonthDays.push(date);
          } else {
              if (!currentYearMonths.includes(month)) currentYearMonths.push(month);
              if (!hierarchicalFolders[year]) hierarchicalFolders[year] = {};
              if (!hierarchicalFolders[year][month]) hierarchicalFolders[year][month] = [];
              hierarchicalFolders[year][month].push(date);
          }
      } else {
          if (!hierarchicalFolders[year]) hierarchicalFolders[year] = {};
          if (!hierarchicalFolders[year][month]) hierarchicalFolders[year][month] = [];
          hierarchicalFolders[year][month].push(date);
      }
  });
  
  const previousYears = Object.keys(hierarchicalFolders).filter(y => y !== currentYear).sort((a,b) => b.localeCompare(a));

  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const displayMovements = selectedDate 
    ? (groupedMovements[selectedDate] || [])
    : (groupedMovements[todayStr] || []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-blue-100 dark:bg-blue-900/50 rounded-2xl text-blue-600 dark:text-blue-400">
          <Package size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800 dark:text-white">
            {isRTL ? "إدارة المخزون" : "Inventory Management"}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            {isRTL
              ? "إضافة البضائع وتحويل العبوات"
              : "Add stock and physical units"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Stock Panel */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-700">
          <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
            <Plus size={20} className="text-emerald-500" />
            {isRTL ? "استيراد بضاعة" : "Import Stock"}
          </h2>

          <div className="space-y-4">
            {/* Product Search */}
            {!selectedProduct ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {isRTL ? "بحث عن منتج" : "Search Product"}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-white"
                    placeholder={
                      isRTL ? "الاسم أو الباركود..." : "Name or Barcode..."
                    }
                    dir={isRTL ? "rtl" : "ltr"}
                  />
                </div>

                {searchTerm && filteredProducts.length > 0 && (
                  <div className="mt-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl overflow-hidden shadow-lg">
                    {filteredProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedProduct(p)}
                        className="w-full text-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-600 flex justify-between items-center border-b border-slate-100 dark:border-slate-600 last:border-0"
                      >
                        <span className="font-medium dark:text-white">
                          {p.name}
                        </span>
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {isRTL ? "قطعة" : "pc"} {p.stock}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-4 flex justify-between items-center border border-emerald-100 dark:border-emerald-800/50">
                <div>
                  <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium mb-1 font-mono">
                    {selectedProduct.barcode}
                  </p>
                  <h3 className="font-bold text-slate-800 dark:text-white text-lg">
                    {selectedProduct.name}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {isRTL ? "المخزون الحالي:" : "Current Stock:"}{" "}
                    <span className="font-bold">{selectedProduct.stock}</span>
                  </p>
                </div>
                <button
                  onClick={() => setSelectedProduct(null)}
                  className="text-slate-400 hover:text-red-500 p-2"
                >
                  {isRTL ? "تغيير" : "Change"}
                </button>
              </div>
            )}

            {selectedProduct && (
              <>
                {selectedProduct.units && selectedProduct.units.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      {isRTL ? "وحدات مسجلة مسبقاً" : "Suggested Units"}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {selectedProduct.units.map((u, i) => (
                        <button
                          key={i}
                          onClick={() => selectSuggestedUnit(u)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-sm transition-colors border border-slate-200 dark:border-slate-600"
                        >
                          {u.name} (
                          <span className="text-emerald-600 font-medium">
                            {u.multiplier}
                          </span>
                          )
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isRTL ? "اسم الوحدة" : "Unit Name"}
                    </label>
                    <input
                      type="text"
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                      placeholder={isRTL ? "مثال: كرتونة" : "e.g. Carton"}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isRTL ? "عدد العبوات في الوحدة" : "Pieces per Unit"}
                    </label>
                    <input
                      type="number"
                      value={multiplier}
                      onChange={(e) =>
                        setMultiplier(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 font-mono"
                      placeholder="12"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isRTL
                        ? "الكمية المضافة (بالوحدة)"
                        : "Quantity (in selected unit)"}
                    </label>
                    <input
                      type="number"
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 font-mono text-xl"
                      placeholder="10"
                    />
                  </div>
                </div>

                {quantity !== "" && multiplier !== "" && (
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/50 flex justify-between items-center">
                    <div>
                      <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                        {isRTL
                          ? "الإجمالي سيضاف للمخزن:"
                          : "Total to add to stock:"}
                      </p>
                      <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                        {Number(quantity) * Number(multiplier)}{" "}
                        {isRTL ? "قطعة" : "pieces"}
                      </p>
                    </div>
                    <button
                      onClick={handleAddStock}
                      disabled={!unitName || !quantity || !multiplier}
                      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-xl shadow-sm transition-colors flex items-center gap-2"
                    >
                      <Save size={20} />
                      {isRTL ? "حفظ وإضافة" : "Save & Add"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Recent Movements */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-700 h-fit">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <History size={20} className="text-slate-500" />
              {isRTL ? "آخر الحركات" : "Recent Movements"}
            </h2>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="text-sm px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors flex items-center gap-1"
              >
                <X size={14} />
                {isRTL ? "عودة" : "Back"}
              </button>
            )}
          </div>

          {!selectedDate ? (
            <div className="mb-4">
              {/* Hierarchical Folders */}
              <div className="flex items-center gap-3 mb-4">
                 {(selectedYear || selectedMonth) && (
                   <button 
                     onClick={() => {
                       if (selectedMonth) setSelectedMonth(null);
                       else setSelectedYear(null);
                     }}
                     className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors bg-slate-100 dark:bg-slate-800"
                   >
                     <X size={16} />
                   </button>
                 )}
                 <h3 className="font-bold text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-700 pb-1 flex-1">
                   {selectedMonth 
                     ? (isRTL ? "الأيام السابقة" : "Previous Days")
                     : selectedYear 
                       ? (isRTL ? "الشهور السابقة" : "Previous Months")
                       : Object.keys(hierarchicalFolders).length > 0 ? (isRTL ? "السجلات السابقة" : "Previous Records") : (isRTL ? "حركات اليوم" : "Today's Movements")
                   }
                   {selectedYear && !selectedMonth && ` - ${selectedYear}`}
                   {selectedMonth && ` - ${new Date(parseInt(selectedYear as string), parseInt(selectedMonth) - 1, 1).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}`}
                 </h3>
              </div>

              {!selectedYear && !selectedMonth && (
                <>
                  <div className="mb-6 space-y-3 max-h-[300px] overflow-y-auto pr-2">
                    {displayMovements.length > 0 ? displayMovements.slice().reverse().map((m) => {
                      const product = products.find((p) => p.id === m.productId);
                      return (
                        <div key={m.id} onClick={() => setSelectedMovement(m)} className="p-3 rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 flex justify-between items-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition">
                          <div>
                            <h4 className="font-medium text-slate-800 dark:text-white text-sm">{product?.name || "Unknown"}</h4>
                            <p className="text-xs text-slate-500">{m.note}</p>
                          </div>
                          <div className="text-right">
                            <span className={`font-bold text-sm ${m.type === "in" ? "text-emerald-500" : "text-red-500"}`}>
                              {m.type === "in" ? "+" : "-"}{m.quantity}
                            </span>
                            <p className="text-[10px] text-slate-400 mt-1">{new Date(m.date).toLocaleTimeString(isRTL ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit'})}</p>
                          </div>
                        </div>
                      );
                    }) : (
                      <p className="text-center text-slate-500 dark:text-slate-400 py-4 text-sm">{isRTL ? "لا توجد حركات مسجلة اليوم." : "No movements recorded today."}</p>
                    )}
                  </div>

                  {currentMonthDays.length > 0 && (
                     <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-700 pt-4 mb-4">
                       <h4 className="col-span-2 text-sm font-bold text-slate-700 dark:text-slate-300">{isRTL ? "أيام الشهر الحالي" : "Current Month Days"}</h4>
                       {currentMonthDays.map(date => {
                         const count = groupedMovements[date]?.length || 0;
                         return (
                           <button key={date} onClick={() => setSelectedDate(date)} className="p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col items-center justify-center transition-colors text-center">
                              <Calendar size={20} className="text-blue-500 mb-2" />
                              <span className="font-medium text-sm text-slate-700 dark:text-slate-200">{new Date(date).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' })}</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{count} {isRTL ? "حركات" : "movements"}</span>
                           </button>
                         )
                       })}
                     </div>
                  )}

                  {currentYearMonths.length > 0 && (
                     <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-700 pt-4 mb-4">
                       <h4 className="col-span-2 text-sm font-bold text-slate-700 dark:text-slate-300">{isRTL ? "شهور السنة الحالية" : "Current Year Months"}</h4>
                       {currentYearMonths.sort((a,b) => b.localeCompare(a)).map(month => {
                         const daysInMonth = hierarchicalFolders[currentYear][month];
                         const count = daysInMonth.reduce((sum, d) => sum + (groupedMovements[d]?.length || 0), 0);
                         return (
                           <button key={month} onClick={() => {
                             setSelectedYear(currentYear);
                             setSelectedMonth(month);
                           }} className="p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col items-center justify-center transition-colors text-center">
                              <FileText size={20} className="text-blue-500 mb-2" />
                              <span className="font-medium text-sm text-slate-700 dark:text-slate-200">
                                  {new Date(parseInt(currentYear), parseInt(month) - 1, 1).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'long' })}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{count} {isRTL ? "حركات" : "movements"}</span>
                           </button>
                         )
                       })}
                     </div>
                  )}

                  {previousYears.length > 0 && (
                     <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-700 pt-4">
                       <h4 className="col-span-2 text-sm font-bold text-slate-700 dark:text-slate-300">{isRTL ? "السنوات السابقة" : "Previous Years"}</h4>
                       {previousYears.map(year => {
                         const daysInYear = Object.values(hierarchicalFolders[year]).flat();
                         const count = daysInYear.reduce((sum, d) => sum + (groupedMovements[d]?.length || 0), 0);
                         return (
                           <button key={year} onClick={() => setSelectedYear(year)} className="p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col items-center justify-center transition-colors text-center">
                              <FileText size={20} className="text-blue-500 mb-2" />
                              <span className="font-medium text-sm text-slate-700 dark:text-slate-200">{year}</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{count} {isRTL ? "حركات" : "movements"}</span>
                           </button>
                         )
                       })}
                     </div>
                  )}
                </>
              )}

              {selectedYear && !selectedMonth && (
                 <div className="grid grid-cols-2 gap-3">
                   {Object.keys(hierarchicalFolders[selectedYear]).sort((a,b) => b.localeCompare(a)).map(month => {
                     const daysInMonth = hierarchicalFolders[selectedYear][month];
                     const count = daysInMonth.reduce((sum, d) => sum + (groupedMovements[d]?.length || 0), 0);
                     return (
                       <button key={month} onClick={() => setSelectedMonth(month)} className="p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col items-center justify-center transition-colors text-center">
                          <FileText size={20} className="text-blue-500 mb-2" />
                          <span className="font-medium text-sm text-slate-700 dark:text-slate-200">
                              {new Date(parseInt(selectedYear as string), parseInt(month) - 1, 1).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'long' })}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{count} {isRTL ? "حركات" : "movements"}</span>
                       </button>
                     )
                   })}
                 </div>
              )}

              {selectedYear && selectedMonth && (
                 <div className="grid grid-cols-2 gap-3">
                   {hierarchicalFolders[selectedYear][selectedMonth].map(date => {
                     const count = groupedMovements[date]?.length || 0;
                     return (
                       <button key={date} onClick={() => setSelectedDate(date)} className="p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col items-center justify-center transition-colors text-center">
                          <Calendar size={20} className="text-blue-500 mb-2" />
                          <span className="font-medium text-sm text-slate-700 dark:text-slate-200">
                              {new Date(date).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' })}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{count} {isRTL ? "حركات" : "movements"}</span>
                       </button>
                     )
                   })}
                 </div>
              )}
            </div>
          ) : (
            <div className="mb-4">
                 <h3 className="font-bold text-slate-700 dark:text-slate-300 mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                     {new Date(selectedDate).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                 </h3>
                 
                 <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                  {displayMovements
                    .slice()
                    .reverse()
                    .map((m) => {
                      const product = products.find((p) => p.id === m.productId);
                      return (
                        <div
                          key={m.id}
                          onClick={() => setSelectedMovement(m)}
                          className="p-3 rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 flex justify-between items-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                        >
                          <div>
                            <h4 className="font-medium text-slate-800 dark:text-white text-sm">
                              {product?.name || "Unknown"}
                            </h4>
                            <p className="text-xs text-slate-500">{m.note}</p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`font-bold text-sm ${m.type === "in" ? "text-emerald-500" : "text-red-500"}`}
                            >
                              {m.type === "in" ? "+" : "-"}
                              {m.quantity}
                            </span>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(m.date).toLocaleTimeString(isRTL ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit'})}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  {displayMovements.length === 0 && (
                    <p className="text-center text-slate-500 dark:text-slate-400 py-8 text-sm">
                      {isRTL ? "لا توجد حركات مسجلة في هذا اليوم." : "No movements recorded on this day."}
                    </p>
                  )}
                </div>
            </div>
          )}
        </div>
      </div>

      {/* Movement Details Modal */}
      {selectedMovement && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-xl" dir={isRTL ? "rtl" : "ltr"}>
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center shrink-0">
              <h3 className="font-bold text-slate-800 dark:text-white">
                {isRTL ? "تفاصيل الحركة" : "Movement Details"}
              </h3>
              <button
                onClick={() => setSelectedMovement(null)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-500 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {(() => {
                const product = products.find(p => p.id === selectedMovement.productId);
                return (
                  <>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                      <span className="text-slate-500">{isRTL ? "المنتج" : "Product"}</span>
                      <span className="font-medium text-slate-800 dark:text-white">{product?.name || "Unknown"}</span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                      <span className="text-slate-500">{isRTL ? "تاريخ الحركة" : "Date"}</span>
                      <span className="font-medium text-slate-800 dark:text-white">
                        {new Date(selectedMovement.date).toLocaleString(isRTL ? 'ar-EG' : 'en-US')}
                      </span>
                    </div>

                    {selectedMovement.type === 'in' && selectedMovement.unitName && (
                      <>
                        <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                          <span className="text-slate-500">{isRTL ? "اسم الوحدة" : "Unit Name"}</span>
                          <span className="font-medium text-slate-800 dark:text-white">{selectedMovement.unitName}</span>
                        </div>
                        
                        {selectedMovement.unitQuantity !== undefined && (
                          <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                            <span className="text-slate-500">{isRTL ? "الكمية المضافة بالوحدة" : "Quantity added by unit"}</span>
                            <span className="font-medium text-slate-800 dark:text-white">{selectedMovement.unitQuantity}</span>
                          </div>
                        )}

                        {selectedMovement.unitMultiplier !== undefined && (
                          <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                            <span className="text-slate-500">{isRTL ? "عدد العبوات في الوحدة" : "Pieces per unit"}</span>
                            <span className="font-medium text-slate-800 dark:text-white">{selectedMovement.unitMultiplier}</span>
                          </div>
                        )}
                      </>
                    )}

                    <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                      <span className="text-slate-500">{isRTL ? "إجمالي العبوات المضافة" : "Total pieces added"}</span>
                      <span className={`font-bold ${selectedMovement.type === 'in' ? 'text-emerald-500' : 'text-red-500'}`}>
                        {selectedMovement.type === 'in' ? '+' : '-'}{selectedMovement.quantity}
                      </span>
                    </div>

                    {selectedMovement.previousStock !== undefined && (
                      <div className="flex justify-between items-center py-2 border-b dark:border-slate-700">
                        <span className="text-slate-500">{isRTL ? "العبوات قبل الإضافة" : "Pieces before addition"}</span>
                        <span className="font-bold text-slate-800 dark:text-white">{selectedMovement.previousStock}</span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            
            <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 shrink-0">
              <button
                onClick={() => setSelectedMovement(null)}
                className="w-full py-3 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white font-bold rounded-xl transition-colors"
              >
                {isRTL ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
