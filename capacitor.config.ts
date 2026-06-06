import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gerges.cachier',
  appName: 'كاشير',
  webDir: 'dist',
  bundledWebRuntime: false,

  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#FFFFFF',
      showSpinner: false
    }
  }
};

export default config;