import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeBox({
  value,
  size = 180,
  className = '',
}: {
  value: string;
  size?: number;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0B3D32',
        light: '#F5F1E7',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-2xl bg-[#F5F1E7]/10 animate-pulse ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt="QR Code to join Bingo"
      style={{ width: size, height: size }}
      className={`rounded-2xl border-4 border-[#D6B45C] shadow-xl bg-[#F5F1E7] ${className}`}
    />
  );
}
