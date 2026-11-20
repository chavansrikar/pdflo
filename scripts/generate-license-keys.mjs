/**
 * Generates the ECDSA P-256 key pair used for no-login license activation.
 *
 * Usage:
 *   node scripts/generate-license-keys.mjs
 *
 * Put the private key in LICENSE_SIGNING_PRIVATE_KEY (server only) and the
 * public key in NEXT_PUBLIC_LICENSE_PUBLIC_KEY (safe to ship). Rotating keys
 * invalidates every existing signed token, so customers simply re-activate
 * with their key after a rotation.
 */
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});

const privateDer = privateKey.export({ type: 'pkcs8', format: 'der' });
const publicDer = publicKey.export({ type: 'spki', format: 'der' });

const privateBase64 = Buffer.from(privateDer).toString('base64');
const publicBase64 = Buffer.from(publicDer).toString('base64');

console.log('Sheaf license signing key pair\n');
console.log('1) Server-only private key (set in Vercel; never commit):\n');
console.log(`LICENSE_SIGNING_PRIVATE_KEY=${privateBase64}\n`);
console.log('2) Public key (safe to ship in the client bundle):\n');
console.log(`NEXT_PUBLIC_LICENSE_PUBLIC_KEY=${publicBase64}\n`);
console.log('Optional: LICENSE_TOKEN_DAYS=45 controls how long one token lasts.');
console.log('Redeploy after changing either key. Existing activations will need one re-check.');
