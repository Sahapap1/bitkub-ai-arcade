import { isAddress, parseEther } from 'viem';
import { kubNetwork, solCluster } from '@pwd/shared/chains';
import { GameError } from '@pwd/game-rules';
import { config } from '../../config/index.js';
import { store } from '../../store/index.js';
import { kubClient } from '../wallet/verify.js';

/**
 * Coin summon: the player pays the chain's own coin, the server checks the payment ON THE CHAIN and only then rolls.
 *
 * What is verified for KUB (a plain native transfer; no payment contract exists in this repo):
 *   tx exists and succeeded · it was sent FROM the wallet linked to this game account · TO the treasury address ·
 *   value ≥ price × count · enough confirmations · the hash was never used before (claimed once, by this player).
 *
 * Not covered, on purpose: smart-account wallets (KUB Wallet). Their transfer is executed by a bundler, so tx.from / tx.to
 * are not the player's, and a plain-transfer check would either reject a real payment or be spoofable. They need a payment
 * contract that emits an event. Solana payments are not built yet. See README "Coin summon: what is missing".
 */

const treasuryOf = (chain) => {
  const t = config.coinTreasury[chain];
  return t && isAddress(t) ? t.toLowerCase() : null;
};
const valid = (v) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? String(v) : null);
const priceWei = (price, count) => parseEther(price) * BigInt(count);
const claimsSupported = () => typeof store.claimTx === 'function';

/** What the Shop may show. Price and treasury come from here only; the client never decides them. */
export function coinConfig() {
  const net = kubNetwork(config.kubNetwork);
  const cluster = solCluster(config.solCluster);
  const kubPrice = valid(config.coinPrice.kub);
  const treasury = treasuryOf('kub');
  let kubWhy = null;
  if (!kubPrice) kubWhy = 'no_price';
  else if (!treasury) kubWhy = 'no_treasury';
  else if (!claimsSupported()) kubWhy = 'no_ledger';
  return {
    paymentReady: kubWhy === null,
    chains: {
      kub: { chain: 'kub', name: net.name, chainId: net.id, symbol: net.symbol, price: kubPrice, treasury, ready: kubWhy === null, why: kubWhy },
      sol: { chain: 'sol', name: cluster.name, symbol: 'SOL', price: valid(config.coinPrice.sol), treasury: null, ready: false, why: 'not_built' },
    },
  };
}

const fail = (code, message, status = 400) => { throw new GameError(code, message, status); };

/** Checks one KUB payment on the chain. Throws TX_PENDING (retry soon), TX_FAILED or TX_INVALID. Charges nothing itself. */
export async function verifyKubPayment({ txHash, from, count }) {
  const cfg = coinConfig().chains.kub;
  if (!cfg.ready) fail('COIN_SUMMON_UNAVAILABLE', 'Coin summon is not open yet.', 503);
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) fail('TX_INVALID', 'That is not a valid transaction hash');
  const hash = txHash.toLowerCase();
  const pending = () => fail('TX_PENDING', 'The payment is not confirmed yet. Please wait a few seconds.', 409);

  let tx;
  let receipt;
  try {
    [tx, receipt] = await Promise.all([kubClient.getTransaction({ hash }), kubClient.getTransactionReceipt({ hash })]);
  } catch (err) {
    if (/not be found|not found/i.test(`${err?.name} ${err?.shortMessage ?? err?.message}`)) return pending();
    fail('CHAIN_UNAVAILABLE', 'Could not reach the KUB network to check the payment. Try again.', 503);
  }
  if (receipt.status !== 'success') fail('TX_FAILED', 'The payment transaction failed on the chain. Nothing was credited.');
  if (tx.chainId !== undefined && Number(tx.chainId) !== cfg.chainId) fail('TX_INVALID', 'The payment was sent on a different network');
  if (tx.from.toLowerCase() !== from) fail('TX_INVALID', 'The payment came from a different wallet than the one linked to your account');
  if (!tx.to || tx.to.toLowerCase() !== cfg.treasury) fail('TX_INVALID', 'The payment was not sent to the game address');
  if (tx.value < priceWei(cfg.price, count)) fail('TX_INVALID', `The payment is less than the price (${cfg.price} ${cfg.symbol} per summon)`);
  const latest = await kubClient.getBlockNumber();
  if (latest - receipt.blockNumber + 1n < BigInt(config.coinConfirmations)) return pending();
  return { hash };
}

/** Claims the transaction for this player for good. Another player's claim means the hash was already used. */
export async function claimPayment(chain, hash, playerId) {
  const res = await store.claimTx(`${chain}:${hash}`, playerId);
  if (!res.ok) fail('TX_USED', 'This transaction was already used', 409);
}
