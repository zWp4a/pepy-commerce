// Genera el hash de contraseña y el SQL para crear (o resetear) un usuario admin.
// Uso:
//   node scripts/create-admin.mjs admin@pepy.uy "una-contraseña-larga-y-única"
// Después corré el SQL que imprime contra D1 local o remoto:
//   npx wrangler d1 execute pepy-db --local  --command "..."
//   npx wrangler d1 execute pepy-db --remote --command "..."

const PBKDF2_ITERATIONS = 210_000;

function toBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

const [, , email, password] = process.argv;
if (!email || !password) {
  console.error('Uso: node scripts/create-admin.mjs <email> "<contraseña>"');
  process.exit(1);
}
if (password.length < 10) {
  console.error("La contraseña debe tener al menos 10 caracteres.");
  process.exit(1);
}

const hash = await hashPassword(password);
const id = crypto.randomUUID();
const escapedEmail = email.replace(/'/g, "''");
const escapedHash = hash.replace(/'/g, "''");

console.log(
  `INSERT INTO admin_users (id, email, password_hash) VALUES ('${id}', '${escapedEmail}', '${escapedHash}') ` +
    `ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash;`,
);
