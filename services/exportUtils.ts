import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';
import jsPDF from 'jspdf';

const FOLDER_NAME = 'Cashier';

const ensureCashierFolder = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      if (Capacitor.getPlatform() === 'android') {
        const perm = await Filesystem.requestPermissions();
        console.log('Storage permissions:', perm);
      }
      await Filesystem.mkdir({
        path: FOLDER_NAME,
        directory: Directory.Documents,
        recursive: true
      });
    } catch (e) {
      // Typically throws if the folder already exists, which is fine
      console.log('Folder creation check:', e);
    }
  }
};

/**
 * Save PDF using JS PDF output based on environment
 * On Web: uses standard jsPDF download
 * On Mobile (Capacitor): writes to local file system and opens it
 * @param pdf jsPDF instance
 * @param defaultFileName Default file name suggested
 */
export const saveAndOpenPDF = async (pdf: jsPDF, defaultFileName: string) => {
  const fileName = window.prompt("ادخل اسم الملف / Enter file name:", defaultFileName);
  if (!fileName) {
    // user cancelled
    return;
  }
  
  const finalFileName = fileName.endsWith('.pdf') ? fileName : fileName + '.pdf';

  if (!Capacitor.isNativePlatform()) {
    // Web environment
    pdf.save(finalFileName);
    alert('تم تحميل الملف بنجاح / File downloaded successfully.');
    return;
  }

  try {
    await ensureCashierFolder();

    const base64Str = pdf.output('datauristring');
    const base64Data = base64Str.split(',')[1]; // Remove 'data:application/pdf;base64,'

    const savedFile = await Filesystem.writeFile({
      path: `${FOLDER_NAME}/${finalFileName}`,
      data: base64Data,
      directory: Directory.Documents,
    });

    alert('تم حفظ الملف بنجاح في مجلد Cashier! جاري الفتح...');

    // Open the file
    await FileOpener.openFile({
      path: savedFile.uri,
    });
  } catch (error) {
    console.error('Error saving or opening PDF:', error);
    alert('حدث خطأ أثناء حفظ الملف / Error saving file: ' + String(error));
  }
};

/**
 * Save text or JSON data to a file
 */
export const saveAndOpenDataFile = async (data: string, defaultFileName: string, mimeType: string = 'application/json') => {
  const fileName = window.prompt("ادخل اسم الملف / Enter file name:", defaultFileName);
  if (!fileName) {
    return;
  }

  if (!Capacitor.isNativePlatform()) {
    // Web environment
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    alert('تم تحميل الملف بنجاح / File downloaded successfully.');
    return;
  }

  try {
    await ensureCashierFolder();

    const savedFile = await Filesystem.writeFile({
      path: `${FOLDER_NAME}/${fileName}`,
      data: data,
      directory: Directory.Documents,
      encoding: Encoding.UTF8, // Use utf8 encoding for standard text/json
    });

    alert('تم حفظ الملف بنجاح في مجلد Cashier! جاري الفتح...');

    await FileOpener.openFile({
      path: savedFile.uri,
    });
  } catch (error) {
    console.error('Error saving or opening file:', error);
    alert('حدث خطأ أثناء حفظ الملف / Error saving file: ' + String(error));
  }
};
