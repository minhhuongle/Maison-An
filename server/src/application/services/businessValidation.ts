import { ValidationError } from './operationsService';

export type BusinessInput = Record<string, unknown>;

export function field(input: BusinessInput, key: string, max = 200): string {
  const value = input[key];
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new ValidationError(`Vui lòng nhập ${key} (tối đa ${max} ký tự).`);
  }
  return value.trim();
}

export function optionalField(input: BusinessInput, key: string, max = 500): string {
  return input[key] === undefined || input[key] === '' ? '' : field(input, key, max);
}

export function choice<T extends string>(input: BusinessInput, key: string, options: readonly T[]): T {
  const value = options.find((option) => option === input[key]);
  if (!value) throw new ValidationError(`Giá trị ${key} không hợp lệ.`);
  return value;
}

export function integer(input: BusinessInput, key: string, min = 1, max = 1_000_000_000): number {
  const value = input[key];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new ValidationError(`${key} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return value;
}

export function instant(input: BusinessInput, key: string): string {
  const value = field(input, key, 35);
  const time = Date.parse(value);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(time)) {
    throw new ValidationError(`Ngày giờ ${key} không hợp lệ hoặc thiếu múi giờ.`);
  }
  return new Date(time).toISOString();
}

