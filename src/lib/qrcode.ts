import QRCode from "qrcode";

export function tableQrPath(locale: string, restaurantSlug: string, tableCode: string) {
  return `/${locale}/r/${restaurantSlug}/t/${tableCode}`;
}

export async function buildQRCodeSvg(url: string) {
  return QRCode.toString(url, {
    errorCorrectionLevel: "M",
    margin: 2,
    type: "svg"
  });
}

export async function buildQRCodeDataUri(url: string) {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 220
  });
}
