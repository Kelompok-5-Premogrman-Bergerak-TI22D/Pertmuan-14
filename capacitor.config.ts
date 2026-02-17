import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.ionic.starter',
  appName: 'dana-kilat',
  webDir: 'www',
  plugins: {
    BarcodeScanningPlugin: {
      // Aktifkan Google ML Kit mode
      googleMLKitEnabled: true
    }
  }
};

export default config;