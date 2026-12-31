import 'dotenv/config';
// Old deployments may still provide the original variable names.
for (const [name,value] of Object.entries(process.env)) {
  if (name.startsWith('LUXORA_') && value !== undefined) process.env[name.replace(/^LUXORA_/,'MAISONAN_')] ??= value;
}
