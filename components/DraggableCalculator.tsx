
import React, { useState, useEffect, useRef } from 'react';
import { X, Delete, Divide, Plus, Minus, Equal, Calculator, Percent } from 'lucide-react';

interface DraggableCalculatorProps {
  onClose: () => void;
}

export const DraggableCalculator: React.FC<DraggableCalculatorProps> = ({ onClose }) => {
  const [position, setPosition] = useState({ x: window.innerWidth / 2 - 120, y: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // expression: What the user types (e.g. "10 + 5")
  const [expression, setExpression] = useState('');
  // preview: The calculated result shown below (e.g. "15")
  const [preview, setPreview] = useState('');
  // isResult: flag to know if the current expression is a final result from previous calc
  const [isResult, setIsResult] = useState(false);

  const nodeRef = useRef<HTMLDivElement>(null);

  // Mouse Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (nodeRef.current) {
        const rect = nodeRef.current.getBoundingClientRect();
        const dragAreaHeight = 150; 
        if (e.clientY - rect.top > dragAreaHeight) return;

        setDragOffset({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        });
        setIsDragging(true);
    }
  };

  // Touch Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (nodeRef.current) {
        const rect = nodeRef.current.getBoundingClientRect();
        const touch = e.touches[0];
        const dragAreaHeight = 150; 
        
        if (touch.clientY - rect.top > dragAreaHeight) return;

        setDragOffset({
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        });
        setIsDragging(true);
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        e.preventDefault();
        setPosition({
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y
        });
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isDragging) {
        e.preventDefault();
        const touch = e.touches[0];
        setPosition({
          x: touch.clientX - dragOffset.x,
          y: touch.clientY - dragOffset.y
        });
      }
    };

    const handleUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleUp);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('touchend', handleUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleUp);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleUp);
    };
  }, [isDragging, dragOffset]);

  // Safe Calculation Helper
  const calculate = (expr: string): string => {
      try {
          if (!expr) return '';
          // Prepare for eval
          const cleanExpr = expr.replace(/×/g, '*').replace(/÷/g, '/');
          
          // Don't calculate if it ends with an operator
          if (/[\+\-\*\/]$/.test(cleanExpr)) return '';

          // eslint-disable-next-line no-eval
          const res = eval(cleanExpr);
          if (!isFinite(res) || isNaN(res)) return '';
          return String(Number(res.toFixed(4)));
      } catch (e) {
          return '';
      }
  };

  const handleNumber = (num: string) => {
    let newExpr = expression;
    if (isResult) {
      newExpr = num;
      setIsResult(false);
    } else {
      newExpr = expression === '0' ? num : expression + num;
    }
    setExpression(newExpr);
    setPreview(calculate(newExpr));
  };

  const handleOperator = (op: string) => {
    setIsResult(false);
    let newExpr = expression;
    const lastChar = expression.slice(-1);
    const operators = ['+', '-', '×', '÷'];
    
    // If empty and operator is minus (negative number)
    if (expression === '' && op !== '-') return;
    if (expression === '' && op === '-') {
        newExpr = '-';
        setExpression(newExpr);
        return;
    }

    // Replace last operator if user changes mind
    if (operators.includes(lastChar)) {
        newExpr = expression.slice(0, -1) + op;
    } else {
        newExpr = expression + op;
    }
    
    setExpression(newExpr);
    // Usually don't show preview if ending in operator, or show last valid
    setPreview(calculate(newExpr));
  };

  const handleEqual = () => {
    if (preview) {
        setExpression(preview);
        setPreview(''); // Hide preview
        setIsResult(true);
    } else {
        // Fallback calculation if preview is empty (rare case or direct equals)
        const calc = calculate(expression);
        if (calc) {
            setExpression(calc);
            setPreview('');
            setIsResult(true);
        }
    }
  };

  const handlePercentage = () => {
      try {
          const calc = calculate(expression);
          if (calc) {
              const val = parseFloat(calc) / 100;
              const valStr = String(val);
              setExpression(valStr);
              setPreview('');
              setIsResult(true);
          }
      } catch(e) {}
  };

  const handleClear = () => {
    setExpression('');
    setPreview('');
    setIsResult(false);
  };
  
  const handleDelete = () => {
      if (isResult) {
          setExpression('');
          setPreview('');
          setIsResult(false);
      } else {
          const newExpr = expression.slice(0, -1);
          setExpression(newExpr);
          setPreview(calculate(newExpr));
      }
  };

  // Android Style Classes - Smaller
  const baseBtn = "h-12 w-12 rounded-full flex items-center justify-center text-xl font-medium transition-all active:scale-95 shadow-md select-none";
  
  const themeNum = `${baseBtn} bg-slate-800 text-white hover:bg-slate-700`;
  const themeFunc = `${baseBtn} bg-slate-300 text-slate-900 font-bold hover:bg-slate-200`;
  const themeOp = `${baseBtn} bg-blue-600 text-white hover:bg-blue-500`;

  return (
    <div 
      ref={nodeRef}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      style={{ 
        position: 'fixed', 
        left: position.x, 
        top: position.y,
        zIndex: 1000,
        touchAction: 'none' 
      }}
      className="w-[240px] bg-[#17181a] rounded-[24px] overflow-hidden shadow-2xl border border-slate-700 animate-in fade-in zoom-in duration-200 flex flex-col"
    >
      {/* Header / Drag Handle */}
      <div className="pt-3 px-4 flex justify-between items-center cursor-move text-slate-400">
        <div className="flex items-center gap-2">
            <Calculator size={16} />
            <span className="text-[10px] font-bold uppercase tracking-wider">Calculator</span>
        </div>
        <button 
          onClick={(e) => { e.stopPropagation(); onClose(); }} 
          className="p-1.5 hover:bg-red-500 hover:text-white rounded-full transition-colors"
          onTouchEnd={(e) => { e.stopPropagation(); onClose(); }}
        >
            <X size={16} />
        </button>
      </div>

      {/* Display Area */}
      <div className="px-4 py-2 text-right flex flex-col justify-end h-24 cursor-move">
        {/* Main Equation */}
        <div className={`text-white break-words break-all leading-tight transition-all duration-200 ${preview ? 'text-2xl mb-1' : 'text-4xl font-light'}`}>
            {expression || '0'}
        </div>
        
        {/* Live Preview Result (Only shows when there is a preview) */}
        {preview && (
            <div className="text-xl font-medium text-slate-400 min-h-[1.75rem]">
                {preview}
            </div>
        )}
      </div>

      {/* Keypad */}
      <div className="p-3 grid grid-cols-4 gap-2 bg-[#17181a]">
        {/* Row 1 */}
        <button onClick={handleClear} className={themeFunc}>AC</button>
        <button onClick={handleDelete} className={themeFunc}><Delete size={18} /></button>
        <button onClick={handlePercentage} className={themeFunc}><Percent size={18} /></button>
        <button onClick={() => handleOperator('÷')} className={themeOp}><Divide size={18} /></button>

        {/* Row 2 */}
        <button onClick={() => handleNumber('7')} className={themeNum}>7</button>
        <button onClick={() => handleNumber('8')} className={themeNum}>8</button>
        <button onClick={() => handleNumber('9')} className={themeNum}>9</button>
        <button onClick={() => handleOperator('×')} className={themeOp}>×</button>

        {/* Row 3 */}
        <button onClick={() => handleNumber('4')} className={themeNum}>4</button>
        <button onClick={() => handleNumber('5')} className={themeNum}>5</button>
        <button onClick={() => handleNumber('6')} className={themeNum}>6</button>
        <button onClick={() => handleOperator('-')} className={themeOp}><Minus size={18} /></button>

        {/* Row 4 */}
        <button onClick={() => handleNumber('1')} className={themeNum}>1</button>
        <button onClick={() => handleNumber('2')} className={themeNum}>2</button>
        <button onClick={() => handleNumber('3')} className={themeNum}>3</button>
        <button onClick={() => handleOperator('+')} className={themeOp}><Plus size={18} /></button>

        {/* Row 5 */}
        <button onClick={() => handleNumber('0')} className={`${themeNum} col-span-2 w-full !rounded-[24px]`}>0</button>
        <button onClick={() => handleNumber('.')} className={themeNum}>.</button>
        <button onClick={handleEqual} className={`${themeOp} bg-emerald-500 hover:bg-emerald-400`}><Equal size={18} /></button>
      </div>
      <div className="h-3"></div>
    </div>
  );
};
