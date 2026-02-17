import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonButton,
  IonGrid,
  IonRow,
  IonCol,
  IonList,
  IonItem,
  IonLabel,
  IonNote,
  IonFab,
  IonFabButton,
  AlertController,
  ToastController,
  Platform
} from '@ionic/angular/standalone';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Preferences } from '@capacitor/preferences';
import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  flash,
  water,
  gameController,
  apps,
  arrowUpCircle,
  arrowDownCircle,
  scanOutline,
  storefrontOutline
} from 'ionicons/icons';

interface HistoryItem {
  merchant: string;
  nominal: number;
  waktu: string;
  type: 'in' | 'out';
}

interface QRData {
  merchant: string;
  harga: number;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    IonButton,
    IonGrid,
    IonRow,
    IonCol,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonFab,
    IonFabButton,
    CommonModule,
    RouterModule
  ],
})
export class HomePage {

  saldo = 100000;
  history: HistoryItem[] = [];

  constructor(
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private platform: Platform
  ) {
    addIcons({
      'notifications-outline': notificationsOutline,
      'flash': flash,
      'water': water,
      'game-controller': gameController,
      'apps': apps,
      'arrow-up-circle': arrowUpCircle,
      'arrow-down-circle': arrowDownCircle,
      'scan-outline': scanOutline,
      'storefront-outline': storefrontOutline
    });

    this.loadData();
  }

  async loadData(): Promise<void> {
    try {
      const saldoData = await Preferences.get({ key: 'saldo' });
      if (saldoData.value) {
        this.saldo = parseInt(saldoData.value, 10);
      }

      const historyData = await Preferences.get({ key: 'history' });
      if (historyData.value) {
        this.history = JSON.parse(historyData.value);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }

  async saveData(): Promise<void> {
    try {
      await Preferences.set({ key: 'saldo', value: this.saldo.toString() });
      await Preferences.set({ key: 'history', value: JSON.stringify(this.history) });
    } catch (error) {
      console.error('Error saving data:', error);
    }
  }

  async isiSaldo(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: '💰 Isi Saldo',
      message: 'Masukkan nominal top up',
      inputs: [
        {
          name: 'nominal',
          type: 'number',
          placeholder: 'Contoh: 50000',
          min: 10000
        }
      ],
      buttons: [
        {
          text: 'Batal',
          role: 'cancel'
        },
        {
          text: 'Top Up',
          handler: (data: any) => {
            const nominal = parseInt(data.nominal, 10);

            if (!nominal || nominal <= 0) {
              this.showToast('⚠️ Nominal tidak valid', 'warning');
              return false;
            }

            if (nominal < 10000) {
              this.showToast('⚠️ Minimal top up Rp 10.000', 'warning');
              return false;
            }

            this.saldo += nominal;
            this.history.unshift({
              merchant: 'Top Up Saldo',
              nominal: nominal,
              waktu: new Date().toLocaleString('id-ID'),
              type: 'in'
            });

            this.saveData();
            this.showToast(`✅ Top up Rp ${nominal.toLocaleString('id-ID')} berhasil!`, 'success');
            return true;
          }
        }
      ]
    });

    await alert.present();
  }

  async scanQR(): Promise<void> {
    try {
      console.log('🎯 Starting QR Scan...');

      const supported = await BarcodeScanner.isSupported();
      console.log('📱 Device supported:', supported);

      if (!supported.supported) {
        await this.showToast('❌ Device tidak mendukung barcode scanner', 'danger');
        return;
      }

      let permission = await BarcodeScanner.checkPermissions();
      console.log('🔐 Permission status:', permission);

      if (permission.camera === 'prompt' || permission.camera === 'prompt-with-rationale') {
        console.log('🔐 Requesting camera permission...');
        permission = await BarcodeScanner.requestPermissions();
        console.log('🔐 Permission after request:', permission);
      }

      if (permission.camera !== 'granted') {
        const alert = await this.alertCtrl.create({
          header: '📸 Izin Kamera Diperlukan',
          message: 'Aplikasi membutuhkan akses kamera untuk scan QR Code. Silakan aktifkan di Settings.',
          buttons: [
            {
              text: 'Batal',
              role: 'cancel'
            },
            {
              text: 'Buka Settings',
              handler: async () => {
                await BarcodeScanner.openSettings();
              }
            }
          ]
        });
        await alert.present();
        return;
      }

      console.log('✅ Permission granted, preparing scanner...');

      try {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        console.log('✅ Google Barcode Scanner module ready');
      } catch (moduleError) {
        console.log('⚠️ Module already installed or not needed');
      }

      document.querySelector('body')?.classList.add('barcode-scanner-active');
      console.log('✅ Background hidden, starting scan...');

      const result = await BarcodeScanner.scan({
        formats: []
      });

      console.log('📊 Scan completed:', result);

      document.querySelector('body')?.classList.remove('barcode-scanner-active');

      if (result.barcodes && result.barcodes.length > 0) {
        const qrData = result.barcodes[0].rawValue;
        console.log('✅ QR Data found:', qrData);

        if (qrData) {
          await this.prosesPembayaran(qrData);
        } else {
          await this.showToast('⚠️ QR Code tidak memiliki data', 'warning');
        }
      } else {
        console.log('⚠️ No barcode detected');
        await this.showToast('⚠️ Tidak ada QR code terdeteksi', 'warning');
      }

    } catch (error: any) {
      console.error('❌ Scan failed:', error);

      document.querySelector('body')?.classList.remove('barcode-scanner-active');

      let message = 'Gagal melakukan scan';

      if (error.message) {
        if (error.message.includes('cancelled') || error.message.includes('User cancelled')) {
          message = 'Scan dibatalkan';
        } else if (error.message.includes('permission')) {
          message = 'Izin kamera ditolak';
        } else if (error.message.includes('not available')) {
          message = 'Scanner tidak tersedia';
        } else {
          message = error.message;
        }
      }

      await this.showToast(`❌ ${message}`, 'danger');
    }
  }

  async prosesPembayaran(rawData: string): Promise<void> {
    try {
      console.log('💳 Processing payment data:', rawData);

      const qrData: QRData = JSON.parse(rawData);
      const merchant = qrData.merchant;
      const harga = qrData.harga;

      console.log('🏪 Merchant:', merchant);
      console.log('💰 Harga:', harga);

      if (!merchant || !harga) {
        await this.showToast('❌ Data QR tidak lengkap', 'danger');
        return;
      }

      if (this.saldo >= harga) {
        const sisaSaldo = this.saldo - harga;

        const alert = await this.alertCtrl.create({
          header: '💳 Konfirmasi Pembayaran',
          subHeader: merchant,
          message: `
  Nominal: Rp ${harga.toLocaleString('id-ID')}
  
  Saldo Anda: Rp ${this.saldo.toLocaleString('id-ID')}
  Sisa Saldo: Rp ${sisaSaldo.toLocaleString('id-ID')}
          `,
          buttons: [
            {
              text: 'Batal',
              role: 'cancel'
            },
            {
              text: '✅ Bayar',
              handler: () => {
                this.saldo -= harga;

                this.history.unshift({
                  merchant: merchant,
                  nominal: harga,
                  waktu: new Date().toLocaleString('id-ID', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  }),
                  type: 'out'
                });

                this.saveData();
                this.showToast(`✅ Pembayaran ke ${merchant} berhasil!`, 'success');
              }
            }
          ]
        });

        await alert.present();

      } else {
        const kurang = harga - this.saldo;

        const alert = await this.alertCtrl.create({
          header: '❌ Saldo Tidak Cukup',
          message: `
  Saldo Anda: Rp ${this.saldo.toLocaleString('id-ID')}
  Harga: Rp ${harga.toLocaleString('id-ID')}
  
  Kurang: Rp ${kurang.toLocaleString('id-ID')}
          `,
          buttons: [
            {
              text: 'Tutup',
              role: 'cancel'
            },
            {
              text: '💰 Top Up',
              handler: () => {
                this.isiSaldo();
              }
            }
          ]
        });
        await alert.present();
      }

    } catch (error) {
      console.error('❌ Error parsing QR:', error);
      await this.showToast('❌ Format QR tidak valid!', 'danger');
    }
  }

  async showToast(message: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: message,
      duration: 2500,
      color: color,
      position: 'top'
    });
    await toast.present();
  }
}