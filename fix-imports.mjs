import { readFileSync, writeFileSync } from 'fs';

const files = [
  'D:/cloud-auth/server/api/auth/oauth/[provider]/callback.get.ts',
  'D:/cloud-auth/server/api/auth/oauth/[provider]/token.post.ts'
];

for (const file of files) {
  let c = readFileSync(file, 'utf-8');
  // Fix drizzle/schema imports: need 5 levels up (to project root)
  c = c.replace(/from '\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/drizzle\/schema'/g, "from '../../../../../drizzle/schema'");
  // Fix utils imports: need 4 levels up (to server/)
  c = c.replace(/from '\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/utils\//g, "from '../../../../utils/");
  // Fix drizzle-orm (not relative, leave as-is)
  writeFileSync(file, c, 'utf-8');
  console.log(`Fixed ${file}`);
}
console.log('Done');
