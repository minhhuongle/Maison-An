import { getCountries, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

const regions = new Set<string>(getCountries());
export function registrationPhone(value: unknown, country: unknown) {
  if (typeof value !== 'string' || typeof country !== 'string' || !regions.has(country)) return;
  const raw = value.trim();
  if (raw.length > 28 || !/^\+?[\d\s().-]+$/.test(raw)) return;
  const compact = raw.replace(/[().\s-]/g, '');
  if (country === 'VN' && !/^(?:\+84|0)?[35789]\d{8}$/.test(compact)) return;
  const number = parsePhoneNumberFromString(compact, {defaultCountry:country as CountryCode, extract:false});
  if (number?.country !== country || !number.isValid()) return;
  if (country === 'VN' && number.getType() !== 'MOBILE') return;
  return { phone:number.number, country:number.country };
}

export function phoneKey(input:string) {
  const digits = input.replace(/\D/g,'');
  return registrationPhone(input,'VN')?.phone.slice(1) ?? digits;
}

export function registrationEmail(input:string) {
  const [local,domain,...more] = input.split('@');
  return input.length<=150 && !more.length && !!domain?.includes('.') && local.length<=64 &&
    /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*$/i.test(local) &&
    domain.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}
