import { readFileSync, writeFileSync } from 'fs';

const path = 'D:/cloud-auth/server/api/admin/oauth-providers.get.ts';
let c = readFileSync(path, 'utf-8');
c = c.replace(/\r/g, '');
c = c.replace(/}\n\s*\)\n\s*\)\s*$/, '\n    results.push(resultEntry);\n  }\n  return results;\n});');
writeFileSync(path, c, 'utf-8');
console.log('Fixed oauth-providers.get.ts ending');
