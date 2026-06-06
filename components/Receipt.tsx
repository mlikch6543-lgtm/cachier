import React from 'react';
import { Sale, Settings } from '../types';
import { useTranslation } from 'react-i18next';

interface ReceiptProps {
  sale: Sale;
  settings: Settings;
  title?: string;
}

export const Receipt: React.FC<ReceiptProps> = ({ sale, settings }) => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  
  // Explicitly ignore external title overrides like "Returns & Exchanges" 
  // to ensure all invoices share the exact same standardized title design
  const displayTitle = t('invoice') || 'فاتورة';

  if (settings.receiptFormat === 'a4') {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} className="bg-white text-black font-sans mx-auto" style={{ width: '210mm', minHeight: '297mm', padding: '20mm', direction: isRTL ? 'rtl' : 'ltr', backgroundColor: 'white', color: 'black', boxSizing: 'border-box', border: '1px solid #d1d5db', margin: '0 auto' }}>
        {/* Header Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', borderBottom: '2px solid black', paddingBottom: '24px' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
                <h1 style={{ fontSize: '30px', fontWeight: '900', color: 'black', textTransform: 'uppercase', margin: '0 0 4px 0' }}>{settings.storeName || 'كاشير'}</h1>
                <p style={{ fontSize: '14px', color: '#374151', fontWeight: 'bold', margin: '0' }}>{settings.printHeader || 'أهلاً بكم في متجرنا'}</p>
            </div>
            {settings.storeLogo && (
                <img src={settings.storeLogo || undefined} alt="Logo" style={{ objectFit: 'contain', width: '80px', height: '80px' }} />
            )}
        </div>

        {/* Title */}
        <div style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ border: '2px solid black', padding: '8px 48px', fontSize: '24px', fontWeight: '900', letterSpacing: isRTL ? 'normal' : '4px', textTransform: 'uppercase', backgroundColor: '#f3f4f6' }}>
                {displayTitle}
            </div>
        </div>

        {/* Info Grid */}
        <div style={{ display: 'flex', gap: '24px', marginBottom: '32px' }}>
            <div style={{ border: '2px solid black', padding: '16px', flex: 1 }}>
                <table style={{ width: '100%', fontSize: '16px', fontWeight: 'bold', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr>
                            <td colSpan={2} style={{ padding: '4px 0', color: '#374151', paddingBottom: '4px' }}>{t('ticket_no') || 'رقم الفاتورة'}:</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '0 0', color: 'black', fontWeight: '900', fontSize: '18px', paddingBottom: '12px', borderBottom: '1px solid #d1d5db', textAlign: isRTL ? 'right' : 'left' }}>#{sale.id.slice(-6)}</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '4px 0', color: '#374151', paddingTop: '12px', paddingBottom: '4px' }}>{t('customer') || 'العميل'}:</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '0 0', color: 'black', fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>{sale.customerName || 'عميل عام'}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            
            <div style={{ border: '2px solid black', padding: '16px', flex: 1 }}>
                <table style={{ width: '100%', fontSize: '16px', fontWeight: 'bold', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr>
                            <td colSpan={2} style={{ padding: '4px 0', color: '#374151', paddingBottom: '4px' }}>{t('date') || 'التاريخ'}:</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '0 0', color: 'black', fontWeight: '900', paddingBottom: '12px', borderBottom: '1px solid #d1d5db', textAlign: isRTL ? 'right' : 'left' }}>{new Date(sale.date).toLocaleDateString('en-GB')}</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '4px 0', color: '#374151', paddingTop: '12px', paddingBottom: '4px' }}>{t('time') || 'الوقت'}:</td>
                        </tr>
                        <tr>
                            <td colSpan={2} style={{ padding: '0 0', color: 'black', fontWeight: '900', textAlign: isRTL ? 'right' : 'left', direction: 'ltr' }}>{new Date(sale.date).toLocaleTimeString('en-US', {hour12: true})}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
        
        {/* Items Table */}
        <div style={{ marginBottom: '32px' }}>
            <table style={{ width: '100%', fontSize: '16px', borderCollapse: 'collapse', border: '2px solid black', fontWeight: 'bold' }}>
                <thead>
                    <tr style={{ backgroundColor: '#f3f4f6', borderBottom: '2px solid black' }}>
                        <th style={{ border: '2px solid black', padding: '12px', textAlign: 'center', width: '45%', fontWeight: '900', textTransform: 'uppercase', fontSize: '18px' }}>{t('product') || 'المنتج'}</th>
                        <th style={{ border: '2px solid black', padding: '12px', textAlign: 'center', width: '15%', fontWeight: '900', textTransform: 'uppercase', fontSize: '18px' }}>{t('qty') || 'الكمية'}</th>
                        <th style={{ border: '2px solid black', padding: '12px', textAlign: 'center', width: '20%', fontWeight: '900', textTransform: 'uppercase', fontSize: '18px' }}>{t('price') || 'السعر'}</th>
                        <th style={{ border: '2px solid black', padding: '12px', textAlign: 'center', width: '20%', fontWeight: '900', textTransform: 'uppercase', fontSize: '18px' }}>{t('total') || 'الإجمالي'}</th>
                    </tr>
                </thead>
                <tbody>
                    {sale.items.map((item, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid black' }}>
                            <td style={{ border: '2px solid black', padding: '12px', wordBreak: 'break-word', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.name}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '2px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.name
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '12px', textAlign: 'center', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.quantity}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '2px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.quantity
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '12px', textAlign: 'center', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.price.toFixed(2)}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '2px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.price.toFixed(2)
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '12px', textAlign: 'center', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {(item.price * item.quantity).toFixed(2)}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '2px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    (item.price * item.quantity).toFixed(2)
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>

        {/* Totals Section */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '48px' }}>
            <div style={{ width: '60%', border: '2px solid black', padding: '0', fontWeight: 'bold' }}>
                <table style={{ width: '100%', fontSize: '18px', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr style={{ borderBottom: '2px solid black' }}>
                            <td style={{ padding: '12px 16px', color: '#374151', borderLeft: isRTL ? 'none' : '2px solid black', borderRight: isRTL ? '2px solid black' : 'none' }}>{t('subtotal') || 'المجموع الفرعي'}</td>
                            <td style={{ padding: '12px 16px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>{settings.currency} {sale.subtotal.toFixed(2)}</td>
                        </tr>
                        {sale.discount > 0 && (
                            <tr style={{ borderBottom: '2px solid black', color: '#dc2626' }}>
                                <td style={{ padding: '12px 16px', borderLeft: isRTL ? 'none' : '2px solid black', borderRight: isRTL ? '2px solid black' : 'none' }}>{t('discount') || 'الخصم'}</td>
                                <td style={{ padding: '12px 16px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>-{settings.currency} {sale.discount.toFixed(2)}</td>
                            </tr>
                        )}
                        <tr style={{ backgroundColor: '#f3f4f6', fontSize: '24px', borderTop: '4px solid black' }}>
                            <td style={{ padding: '16px', fontWeight: '900', textTransform: 'uppercase' }}>{t('total') || 'الإجمالي'}</td>
                            <td style={{ padding: '16px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>{settings.currency} {sale.total.toFixed(2)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        {/* Footer */}
        <div style={{ textAlign: 'center', fontWeight: 'bold', color: 'black', borderTop: '2px dashed black', paddingTop: '32px' }}>
            <p style={{ fontSize: '24px', marginBottom: '8px', fontWeight: '900', textTransform: 'uppercase', margin: '0' }}>شكرا لزيارتكم!</p>
            <p style={{ fontSize: '18px', color: '#374151', marginBottom: '24px', margin: '8px 0 24px 0' }}>{settings.printFooter || 'نتمنى رؤيتكم مرة أخرى'}</p>
            
            <div style={{ margin: '0 auto', backgroundColor: '#f3f4f6', border: '2px solid black', padding: '16px', fontSize: '18px', fontWeight: '900', width: '75%' }}>
                {isRTL ? 'بدون الفاتورة لا يمكن الاسترجاع أو الاستبدال' : 'No return or exchange without this receipt'}
            </div>
            <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '24px', fontWeight: 'bold' }}>إعداد : جرجس رضا</p>
        </div>
      </div>
    );
  }

  // THERMAL FORMAT
  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="bg-white text-black font-sans mx-auto thermal-receipt" style={{ width: '100%', maxWidth: '80mm', padding: '4mm', direction: isRTL ? 'rtl' : 'ltr', backgroundColor: 'white', color: 'black', fontFamily: 'sans-serif', margin: '0 auto', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            {settings.storeLogo && (
                <img src={settings.storeLogo || undefined} alt="Logo" style={{ margin: '0 auto', marginBottom: '8px', objectFit: 'contain', width: '45px', height: '45px' }} />
            )}
            <h1 style={{ fontSize: '18px', fontWeight: '900', margin: '0', textTransform: 'uppercase', lineHeight: '1.2' }}>{settings.storeName || 'كاشير'}</h1>
            <p style={{ fontSize: '12px', fontWeight: 'bold', margin: '4px 0 0 0' }}>{settings.printHeader || 'أهلاً بكم في متجرنا'}</p>
        </div>

        <div style={{ borderBottom: '2px dashed black', width: '100%', marginBottom: '12px' }}></div>

        <div style={{ textAlign: 'center', marginBottom: '12px' }}>
             <span style={{ border: '2px solid black', padding: '4px 16px', fontSize: '14px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: isRTL ? 'normal' : '2px', display: 'inline-block', backgroundColor: '#f3f4f6' }}>{displayTitle}</span>
        </div>

        <div style={{ marginBottom: '12px' }}>
            <table style={{ width: '100%', border: '2px solid black', borderCollapse: 'collapse', fontSize: '12px', fontWeight: 'bold' }}>
                <tbody>
                    <tr>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', whiteSpace: 'nowrap' }}>{t('ticket_no') || 'رقم الفاتورة'}</td>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>#{sale.id.slice(-6)}</td>
                    </tr>
                    <tr>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', whiteSpace: 'nowrap' }}>{t('date') || 'التاريخ'}</td>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>{new Date(sale.date).toLocaleDateString('en-GB')}</td>
                    </tr>
                    <tr>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', whiteSpace: 'nowrap' }}>{t('time') || 'الوقت'}</td>
                        <td style={{ padding: '6px', borderBottom: '1px solid #d1d5db', textAlign: isRTL ? 'left' : 'right', fontWeight: '900', direction: 'ltr' }}>{new Date(sale.date).toLocaleTimeString('en-US', {hour12: true})}</td>
                    </tr>
                    <tr>
                        <td style={{ padding: '6px', whiteSpace: 'nowrap' }}>{t('customer') || 'العميل'}</td>
                        <td style={{ padding: '6px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900' }}>{sale.customerName || 'عميل عام'}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <div style={{ marginBottom: '16px' }}>
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse', border: '2px solid black', fontWeight: 'bold' }}>
                <thead>
                    <tr style={{ backgroundColor: '#f3f4f6' }}>
                        <th style={{ border: '2px solid black', borderBottom: '2px solid black', padding: '6px', textAlign: 'center', width: '45%' }}>{t('product') || 'صنف'}</th>
                        <th style={{ border: '2px solid black', borderBottom: '2px solid black', padding: '6px', textAlign: 'center', width: '15%' }}>{t('qty') || 'كمية'}</th>
                        <th style={{ border: '2px solid black', borderBottom: '2px solid black', padding: '6px', textAlign: 'center', width: '20%' }}>{t('price') || 'سعر'}</th>
                        <th style={{ border: '2px solid black', borderBottom: '2px solid black', padding: '6px', textAlign: 'center', width: '20%' }}>{t('total') || 'اجمالي'}</th>
                    </tr>
                </thead>
                <tbody>
                    {sale.items.map((item, idx) => (
                        <tr key={idx}>
                            <td style={{ border: '2px solid black', padding: '6px', wordBreak: 'break-word', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.name}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1.5px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.name
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '6px', textAlign: 'center', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.quantity}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1.5px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.quantity
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '6px', textAlign: 'center', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {item.price.toFixed(2)}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1.5px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    item.price.toFixed(2)
                                )}
                            </td>
                            <td style={{ border: '2px solid black', padding: '6px', textAlign: 'center', fontWeight: '900', color: item.isReturned ? '#6b7280' : 'black', backgroundColor: item.isReturned ? '#f9fafb' : 'transparent' }}>
                                {item.isReturned ? (
                                    <span style={{ display: 'inline-block', position: 'relative' }}>
                                        {(item.price * item.quantity).toFixed(2)}
                                        <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1.5px', backgroundColor: '#6b7280' }}></span>
                                    </span>
                                ) : (
                                    (item.price * item.quantity).toFixed(2)
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>

        <div style={{ border: '2px solid black', padding: '0', marginBottom: '16px', fontWeight: 'bold', fontSize: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                    <tr>
                        <td style={{ padding: '8px', borderLeft: isRTL ? 'none' : '2px solid black', borderRight: isRTL ? '2px solid black' : 'none', borderBottom: '1px solid black', width: '50%' }}>{t('subtotal') || 'المجموع الفرعي:'}</td>
                        <td style={{ padding: '8px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900', width: '50%', borderBottom: '1px solid black' }}>{settings.currency} {sale.subtotal.toFixed(2)}</td>
                    </tr>
                    {sale.discount > 0 && (
                        <tr style={{ color: '#dc2626' }}>
                            <td style={{ padding: '8px', borderLeft: isRTL ? 'none' : '2px solid black', borderRight: isRTL ? '2px solid black' : 'none', borderBottom: '1px solid black' }}>{t('discount') || 'الخصم:'}</td>
                            <td style={{ padding: '8px', textAlign: isRTL ? 'left' : 'right', fontWeight: '900', borderBottom: '1px solid black' }}>-{settings.currency} {sale.discount.toFixed(2)}</td>
                        </tr>
                    )}
                    <tr style={{ backgroundColor: '#f3f4f6', fontSize: '14px' }}>
                        <td colSpan={2} style={{ padding: '10px', fontWeight: '900', textTransform: 'uppercase', textAlign: 'center', borderTop: '2px solid black' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                                <span>{t('total') || 'الإجمالي:'}</span>
                                <span>{settings.currency} {sale.total.toFixed(2)}</span>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div style={{ textAlign: 'center', fontWeight: 'bold', color: 'black', marginTop: '16px', borderTop: '2px dashed black', paddingTop: '16px' }}>
            <p style={{ fontSize: '14px', fontWeight: '900', textTransform: 'uppercase', margin: '0 0 4px 0' }}>!شكرا لزيارتكم</p>
            <p style={{ fontSize: '10px', margin: '0' }}>{settings.printFooter || 'شكرًا لزيارتكم!'}</p>
            
            <div style={{ marginTop: '12px', backgroundColor: '#f3f4f6', border: '2px solid black', padding: '6px', fontSize: '10px', fontWeight: '900', width: '100%', boxSizing: 'border-box', textAlign: 'center', textTransform: 'uppercase', letterSpacing: isRTL ? 'normal' : '1px' }}>
                {isRTL ? 'بدون الفاتورة لا يمكن الاسترجاع أو الاستبدال' : 'No return or exchange without this receipt'}
            </div>
            <p style={{ fontSize: '9px', color: '#4b5563', marginTop: '12px', fontWeight: 'bold', margin: '12px 0 0 0' }}>إعداد : جرجس رضا</p>
        </div>
    </div>
  );
};
