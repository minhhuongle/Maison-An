import type { BillingBuyer } from '../../domain/entities/hospitality';
import { optionalField, type BusinessInput } from './businessValidation';
import { ValidationError } from './operationsService';

export function readBuyer(input: BusinessInput): BillingBuyer {
  const name = optionalField(input, 'name', 180);
  const taxId = optionalField(input, 'taxId', 40).replace(/\s+/g, '');
  const address = optionalField(input, 'address', 300);
  const email = optionalField(input, 'email', 150);
  if (taxId && !/^\d{10}(?:-?\d{3})?$|^\d{12}$/.test(taxId)) throw new ValidationError('Mã số thuế người mua chưa đúng định dạng.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Email nhận hóa đơn chưa hợp lệ.');
  return { name: name || undefined, taxId: taxId || undefined, address: address || undefined, email: email || undefined };
}

