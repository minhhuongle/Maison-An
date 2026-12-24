// This key is permanent: assignments, brands and ledgers use the original UUID.
export const demoIdentity = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'AG-GRP',
  name: 'Aurelia Group',
  legacyCodes: ['LUX-GRP', 'AUR-GRP'],
} as const;
export function isDemoIdentity(row: {id:string;code:string}) {
  return row.id===demoIdentity.id && (row.code===demoIdentity.code || demoIdentity.legacyCodes.some(code=>row.code===code));
}
