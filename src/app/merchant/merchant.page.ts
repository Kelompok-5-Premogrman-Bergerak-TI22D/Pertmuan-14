import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonIcon,
  IonButton,
  IonCard,
  IonCardContent,
  IonItem,
  IonLabel,
  IonInput,
  ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  qrCodeOutline,
  downloadOutline,
  homeOutline
} from 'ionicons/icons';

declare const QRCode: any;

interface QRData {
  merchant: string;
  harga: number;
}

@Component({
  selector: 'app-merchant',
  templateUrl: './merchant.page.html',
  styleUrls: ['./merchant.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonIcon,
    IonButton,
    IonCard,
    IonCardContent,
    IonItem,
    IonLabel,
    IonInput
  ]
})
export class MerchantPage implements OnInit {

  merchantName = '';
  harga: number = 0;
  qrCodeDataUrl = '';
  qrDataString = '';

  constructor(private toastCtrl: ToastController) {
    addIcons({
      'qr-code-outline': qrCodeOutline,
      'download-outline': downloadOutline,
      'home-outline': homeOutline
    });
  }

  ngOnInit() {
    this.loadQRCodeLibrary();
  }

  loadQRCodeLibrary(): void {
    if (typeof QRCode !== 'undefined') {
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
    script.onload = () => console.log('✅ QRCode library loaded');
    script.onerror = () => this.showToast('Gagal load QR library', 'danger');
    document.head.appendChild(script);
  }

  loadPreset(merchant: string, harga: number): void {
    this.merchantName = merchant;
    this.harga = harga;
  }

  async generateQR(): Promise<void> {
    if (!this.merchantName || !this.harga) {
      this.showToast('Isi nama merchant dan nominal!', 'warning');
      return;
    }

    if (this.harga <= 0) {
      this.showToast('Nominal harus lebih dari 0!', 'warning');
      return;
    }

    try {
      const qrData: QRData = {
        merchant: this.merchantName,
        harga: this.harga
      };

      this.qrDataString = JSON.stringify(qrData);
      await this.generateQRCodeWithCanvas(this.qrDataString);
      this.showToast('QR Code berhasil dibuat! 🎉', 'success');

    } catch (error) {
      console.error('Error:', error);
      this.showToast('Gagal membuat QR Code', 'danger');
    }
  }

  private async generateQRCodeWithCanvas(data: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const tempDiv = document.createElement('div');
        tempDiv.id = 'qrcode-temp';
        tempDiv.style.display = 'none';
        document.body.appendChild(tempDiv);

        const qrcode = new QRCode(tempDiv, {
          text: data,
          width: 256,
          height: 256,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.H
        });

        setTimeout(() => {
          const canvas = tempDiv.querySelector('canvas') as HTMLCanvasElement;
          if (canvas) {
            this.qrCodeDataUrl = canvas.toDataURL('image/png');
          } else {
            const img = tempDiv.querySelector('img') as HTMLImageElement;
            if (img && img.src) {
              this.qrCodeDataUrl = img.src;
            }
          }

          document.body.removeChild(tempDiv);
          resolve();
        }, 500);

      } catch (error) {
        reject(error);
      }
    });
  }

  async downloadQR(): Promise<void> {
    if (!this.qrCodeDataUrl) {
      this.showToast('Generate QR terlebih dahulu!', 'warning');
      return;
    }

    try {
      const response = await fetch(this.qrCodeDataUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `QR_${this.merchantName.replace(/\s+/g, '_')}_${this.harga}.png`;
      link.click();
      URL.revokeObjectURL(url);
      this.showToast('QR berhasil didownload! 📥', 'success');
    } catch (error) {
      this.showToast('Gagal download QR', 'danger');
    }
  }

  async showToast(message: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: message,
      duration: 2000,
      color: color,
      position: 'top'
    });
    await toast.present();
  }
}