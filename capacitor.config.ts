import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dualtrack.learning',
  appName: '日英双赛道学习',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F6F7F9',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#FFFFFF',
    },
  },
};

export default config;
