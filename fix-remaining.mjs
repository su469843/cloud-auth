import { readFileSync, writeFileSync } from 'fs';

// Fix [provider] files with array index assertions
const apiFiles = [
  'server/api/auth/oauth/[provider]/callback.get.ts',
  'server/api/auth/oauth/[provider]/token.post.ts'
];

for (const f of apiFiles) {
  let c = readFileSync(f, 'utf-8');
  c = c.replace(/rows\[0\]\./g, 'rows[0]!.');
  c = c.replace(/emailUser\[0\]\./g, 'emailUser[0]!.');
  c = c.replace(/user\[0\]\.(?![^;]*\.)/g, 'user[0]!.');
  c = c.replace(/tokenResult\[0\]\./g, 'tokenResult[0]!.');
  c = c.replace(/user\[0\]\s*===\s*0/g, 'user[0]! === 0');
  writeFileSync(f, c, 'utf-8');
  console.log('Fixed: ' + f.split('/').pop());
}

// Fix worker unknown type
const workerPath = 'workers/auth-test/index.ts';
let w = readFileSync(workerPath, 'utf-8');
w = w.replace(
  'const { results: userCount } = await env.sso_db.prepare(\'SELECT COUNT(*) as count FROM users\').all()',
  'const { results: userCount } = await env.sso_db.prepare(\'SELECT COUNT(*) as count FROM users\').all<{count: number}>()'
);
w = w.replace(
  'const { results: clientCount } = await env.sso_db.prepare(\'SELECT COUNT(*) as count FROM oauth_clients\').all()',
  'const { results: clientCount } = await env.sso_db.prepare(\'SELECT COUNT(*) as count FROM oauth_clients\').all<{count: number}>()'
);
writeFileSync(workerPath, w, 'utf-8');
console.log('Fixed: workers/auth-test/index.ts');
