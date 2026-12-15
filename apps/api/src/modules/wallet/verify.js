import { createPublicKey, verify as cryptoVerify } from 'node:crypto';
import { createPublicClient, defineChain, fallback, hashMessage, http, isAddress, recoverMessageAddress } from 'viem';
import { kubNetwork } from '@pwd/shared/chains';
import { GameError } from '@pwd/game-rules';
import { config } from '../../config/index.js';

// ---------- KUB (EVM) ----------

const net = kubNetwork(config.kubNetwork);
const publicClientFor = (network) => createPublicClient({
  chain: defineChain({
    id: network.id,
    name: network.name,
    nativeCurrency: { name: network.symbol, symbol: network.symbol, decimals: 18 },
    rpcUrls: { default: { http: network.rpcs } },
  }),
  transport: fallback(network.rpcs.map((url) => http(url))),
});

// General KUB reads/payments follow the selected env. ERC-1271 KUB Wallet signatures are
// validated against the smart-account contract on mainnet (chain 96), even while building on testnet.
export const kubClient = publicClientFor(net);
const kubMainnetClient = publicClientFor(kubNetwork('mainnet'));

const ERC1271_MAGIC = '0x1626ba7e';
const ERC1271_ABI = [{
  type: 'function', name: 'isValidSignature', stateMutability: 'view',
  inputs: [{ name: 'hash', type: 'bytes32' }, { name: 'signature', type: 'bytes' }],
  outputs: [{ name: '', type: 'bytes4' }],
}];

export const normalizeKub = (address) => (isAddress(address, { strict: false }) ? address.toLowerCase() : null);

/**
 * True when `signature` over `message` comes from `address`.
 * Plain wallets (MetaMask): ecrecover. KUB Wallet accounts are smart accounts whose signatures are
 * ERC-1271 (docs/ai-arcade.md): ask the account contract itself with isValidSignature on chain.
 */
export async function verifyKub(address, message, signature) {
  if (!/^0x[0-9a-fA-F]+$/.test(signature)) return false;
  try {
    const recovered = await recoverMessageAddress({ message, signature });
    if (recovered.toLowerCase() === address.toLowerCase()) return true;
  } catch { /* not a plain 65-byte ECDSA signature: try the smart-account path */ }

  let code;
  try {
    code = await kubMainnetClient.getCode({ address });
  } catch {
    // The KUB RPC is busy or blocked: say so, instead of a vague "signature failed".
    throw new GameError('CHAIN_UNAVAILABLE', 'เช็กลายเซ็นกับเครือข่าย KUB ไม่ได้ในตอนนี้ ลองใหม่อีกครั้งในอีกสักครู่', 503);
  }
  if (code && code !== '0x') {
    try {
      const res = await kubMainnetClient.readContract({
        address, abi: ERC1271_ABI, functionName: 'isValidSignature', args: [hashMessage(message), signature],
      });
      if (res === ERC1271_MAGIC) return true;
    } catch { /* fall through */ }
  }
  // Last resort: viem's universal check (ERC-6492 / counterfactual accounts).
  try {
    return await kubMainnetClient.verifyMessage({ address, message, signature });
  } catch {
    return false;
  }
}

// ---------- Solana (ed25519) ----------

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function base58Decode(str) {
  if (typeof str !== 'string' || !str.length) return null;
  const bytes = [0];
  for (const ch of str) {
    const v = B58.indexOf(ch);
    if (v < 0) return null;
    let carry = v;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry) { bytes.push(carry & 0xff); carry >>= 8; }
  }
  for (const ch of str) { if (ch === '1') bytes.push(0); else break; }
  return Buffer.from(bytes.reverse());
}

export const normalizeSol = (address) => (base58Decode(address)?.length === 32 ? address : null);

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/** Phantom `signMessage` returns a raw 64-byte ed25519 signature; the client sends it base64-encoded. */
export function verifySol(address, message, signatureB64) {
  const pub = base58Decode(address);
  const sig = Buffer.from(signatureB64, 'base64');
  if (!pub || pub.length !== 32 || sig.length !== 64) return false;
  const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, pub]), format: 'der', type: 'spki' });
  return cryptoVerify(null, Buffer.from(message, 'utf8'), key, sig);
}
