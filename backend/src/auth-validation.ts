import { BadRequestException } from '@nestjs/common';
export function badInput(): never { throw new BadRequestException({ code: 'INVALID_INPUT' }); }
export function record(value: unknown, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) badInput();
  return value as Record<string, unknown>;
}
export function text(value: unknown, max: number, required = true, multiline = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') badInput();
  const result = (multiline ? value.replace(/\r\n?/g, '\n') : value).trim();
  const control = multiline ? /[\u0000-\u0009\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if ((required && !result) || result.length > max || control.test(result)) badInput();
  return result;
}
export function email(value: unknown) {
  const result = text(value, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) badInput();
  return result;
}
export function password(value: unknown, setting = false) {
  if (typeof value !== 'string' || !value || [...value].length > 128 || Buffer.byteLength(value) > 512 || value.includes('\0')) badInput();
  if (setting && [...value].length < 15) badInput();
  return value;
}
const personalFields = ['firstName', 'lastName', 'phone'];
const corporateFields = ['organization', 'taxId', 'legalAddress'];
export type CustomerKind = 'PERSONAL' | 'CORPORATE';
function profileData(body: Record<string, unknown>, kind: CustomerKind) {
  const phone = text(body.phone, 40);
  const digitCount = phone.replace(/\D/g, '').length;
  if (!/^[+\d() .-]+$/.test(phone) || digitCount < 7 || digitCount > 15) badInput();
  const corporate = kind === 'CORPORATE';
  if (!corporate && corporateFields.some(k => body[k] !== undefined)) badInput();
  const taxId = corporate ? text(body.taxId, 8) : null;
  if (corporate && !/^\d{8}$/.test(taxId!)) badInput();
  return { firstName: text(body.firstName, 100), lastName: text(body.lastName, 100), phone,
    organizationName: corporate ? text(body.organization, 200) : null, taxId,
    legalAddress: corporate ? text(body.legalAddress, 500) : null };
}
export function registration(body: unknown) {
  const b = record(body, [...personalFields, ...corporateFields, 'email', 'password', 'type', 'termsAccepted']);
  if (b.type !== 'personal' && b.type !== 'corporate' || b.termsAccepted !== true) badInput();
  const customerType = b.type === 'corporate' ? 'CORPORATE' : 'PERSONAL';
  return { email: email(b.email), password: password(b.password, true), customerType, profile: profileData(b, customerType) } as const;
}
export function loginInput(body: unknown) {
  const b = record(body, ['email', 'password']);
  return { email: email(b.email), password: password(b.password) };
}
export function profileInput(body: unknown, kind: CustomerKind) {
  return profileData(record(body, [...personalFields, ...corporateFields]), kind);
}
export function addressInput(body: unknown) {
  const b = record(body, ['label', 'city', 'address', 'notes']);
  return { label: text(b.label, 100), city: text(b.city, 100), street: text(b.address, 500), details: text(b.notes, 500, false, true) || null };
}
