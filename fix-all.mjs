import { readFileSync, writeFileSync } from 'fs';

// Fix import paths in callback.get.ts
let cb = readFileSync('D:/cloud-auth/server/api/auth/oauth/[provider]/callback.get.ts', 'utf-8');
cb = cb.replace(/from '\.\.\/\.\.\/\.\.\/\.\.\//g, "from '../../../../../");
writeFileSync('D:/cloud-auth/server/api/auth/oauth/[provider]/callback.get.ts', cb, 'utf-8');
console.log('Fixed callback.get.ts');

// Fix import paths in token.post.ts
let tp = readFileSync('D:/cloud-auth/server/api/auth/oauth/[provider]/token.post.ts', 'utf-8');
tp = tp.replace(/from '\.\.\/\.\.\/\.\.\/\.\.\//g, "from '../../../../../");
writeFileSync('D:/cloud-auth/server/api/auth/oauth/[provider]/token.post.ts', tp, 'utf-8');
console.log('Fixed token.post.ts');

// Fix oauth-providers.get.ts - change map to for-of loop with proper structure
let og = readFileSync('D:/cloud-auth/server/api/admin/oauth-providers.get.ts', 'utf-8');

// Replace the map header and closing
og = og.replace(
  /return PROVIDER_TEMPLATES\.map\(template => \{/,
  `const results = [];\n  for (const template of PROVIDER_TEMPLATES) {`
);
// Replace the last closing of the map: the return statement + two closing braces
// The pattern is: `      ...\n    })\n})` 
// Replace the return statement to create resultEntry
og = og.replace(
  /(\s+)return \{/,
  '$1const resultEntry = {'
);
// Replace the map closing `  })` at the very end with for-loop close and return
og = og.replace(
  /\n  \}\)\n\}\)$/,
  '\n    results.push(resultEntry);\n  }\n  return results;\n});'
);

writeFileSync('D:/cloud-auth/server/api/admin/oauth-providers.get.ts', og, 'utf-8');
console.log('Fixed oauth-providers.get.ts');
