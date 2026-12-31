import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isLocalAuditDemo } from '../../runtime';
import { ValidationError } from './operationsService';

type Recipient = { account: string; name: string; demoQr?: string };

// Show the supplied static receipt QR in local demos, without initiating a payment.
export function receivingBank() {
  const demo = isLocalAuditDemo() && process.env.AURELIA_DEMO_MODE === '1';
  if (!demo && (process.env.AURELIA_TPBANK_MANUAL !== '1' || process.env.MAISONAN_RUNTIME_PROFILE === 'online-demo' ||
    process.env.NODE_ENV !== 'production' || process.env.AURELIA_DEMO_MODE === '1' || process.env.DEMO_MODE === 'true')) return;
  try {
    const {account, name, demoQr} = JSON.parse(readFileSync(join(homedir(), '.maison-an', 'aurelia-bank.json'), 'utf8')) as Recipient;
    if (typeof account === 'string' && /^\d{6,19}$/.test(account) && typeof name === 'string' && /^[A-Z][A-Z ]{1,24}$/.test(name)) {
      if (demo) {
        if (typeof demoQr !== 'string' || demoQr.length > 512 || !demoQr.startsWith('000201010211') ||
          !demoQr.includes('0006970423' + tag('01', account) + '0208QRIBFTTA') ||
          !demoQr.includes(tag('59', name)) || !/6304[0-9A-F]{4}$/.test(demoQr)) return;
        return {account, name, demo, demoQr};
      }
      return {account, name, demo};
    }
  } catch { /* Missing or malformed receiver settings disable manual transfers. */ }
}

const tag = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value;

// NAPAS transfer to an account. All field values are ASCII, including the folio reference.
export function bankSlip(bank: Recipient & {demo: boolean}, amount: number, folioNumber: string) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 9999999999999) throw new ValidationError('Số dư không hợp lệ.');
  if (bank.demo) {
    if (!bank.demoQr) throw new ValidationError('Chưa có mã QR.');
    return { account:bank.account, name:bank.name, demo:true, amount, qr:bank.demoQr };
  }
  const reference = 'AUR' + folioNumber.replace(/[^a-zA-Z0-9]/g, '').slice(-22).toUpperCase();
  const details = { ...bank, amount, reference };
  const beneficiary = tag('00','970423') + tag('01', bank.account);
  const merchant = tag('00','A000000727') + tag('01',beneficiary) + tag('02','QRIBFTTA');
  const data = '000201010212' + tag('38',merchant) + '5303704' + tag('54',String(amount)) + '5802VN' +
    tag('59', bank.name) + tag('62',tag('08',reference)) + '6304';
  let crc = 0xffff;
  for (const char of data) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i=0; i<8; i++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return { ...details, qr: data + crc.toString(16).toUpperCase().padStart(4,'0') };
}
