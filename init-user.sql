-- 初始化管理员账户（幂等：可重复执行）
-- 重要：password_hash 必须为 PBKDF2 格式（pbkdf2_sha256$10000$<salt>$<hash>），与 server/utils/crypto.ts 兼容。
-- 请先运行 `node generate-hash.mjs admin123` 生成真实哈希，再用输出替换下方的占位哈希。
-- 切勿直接使用下方的占位值，否则无法登录。
INSERT INTO users (id, username, password_hash, email, nickname, role, status) VALUES ('admin1234567890123456', 'admin', 'pbkdf2_sha256$10000$REPLACE_WITH_OUTPUT_OF_generate_hash_mjs$REPLACE_WITH_OUTPUT_OF_generate_hash_mjs', 'admin@example.com', '管理员', 'admin', 1)
ON CONFLICT(id) DO UPDATE SET
  username = excluded.username,
  password_hash = excluded.password_hash,
  email = excluded.email,
  nickname = excluded.nickname,
  role = excluded.role,
  status = excluded.status;
