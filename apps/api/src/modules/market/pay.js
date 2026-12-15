import { kubNetwork } from '@pwd/shared/chains';
import { GameError } from '@pwd/game-rules';
import { config } from '../../config/index.js';
import { store } from '../../store/index.js';
import { kubClient } from '../wallet/verify.js';

/**
 * Checks one KUB transfer for the Hero Market. A plain native transfer, no contract: the tx must exist and succeed, be sent on
 * the right network, come FROM the buyer's linked wallet and go TO the seller's wallet recorded on the listing, carry at least
 * the price, and have enough confirmations. Smart-account wallets (KUB Wallet) are out of scope for the same reason as the coin
 * summon: a bundler sends their transfer, so tx.from / tx.to are not theirs.
 */
const fail = (code, message, status = 400) => { throw new GameError(code, message, status); };

export async function verifyKubTransfer({ txHash, from, to, minWei }) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) fail('TX_INVALID', 'That is not a valid transaction hash');
  const hash = txHash.toLowerCase();
  const pending = () => fail('TX_PENDING', 'The payment is not confirmed yet. Please wait a few seconds.', 409);
  const net = kubNetwork(config.kubNetwork);

  let tx;
  let receipt;
  try {
    [tx, receipt] = await Promise.all([kubClient.getTransaction({ hash }), kubClient.getTransactionReceipt({ hash })]);
  } catch (err) {
    if (/not be found|not found/i.test(`${err?.name} ${err?.shortMessage ?? err?.message}`)) return pending();
    fail('CHAIN_UNAVAILABLE', 'Could not reach the KUB network to check the payment. Try again.', 503);
  }
  if (receipt.status !== 'success') fail('TX_FAILED', 'The payment transaction failed on the chain. No hero was transferred.');
  if (tx.chainId !== undefined && Number(tx.chainId) !== net.id) fail('TX_INVALID', 'The payment was sent on a different network');
  if (tx.from.toLowerCase() !== from.toLowerCase()) fail('TX_INVALID', 'The payment came from a different wallet than the one linked to your account');
  if (!tx.to || tx.to.toLowerCase() !== to.toLowerCase()) fail('TX_INVALID', "The payment was not sent to the seller's wallet");
  if (tx.value < BigInt(minWei)) fail('TX_INVALID', 'The payment is less than the price');
  const latest = await kubClient.getBlockNumber();
  if (latest - receipt.blockNumber + 1n < BigInt(config.coinConfirmations)) return pending();
  return { hash };
}

/**
 * One transaction pays for ONE listing, ever. The owner recorded in the shared ledger is the listing, not the player: the same
 * player sending the same hash again for the same listing is fine (a retry), but the hash can never buy a second hero and can
 * never also be used for a coin summon.
 */
export async function claimPayment(hash, listingId) {
  if (typeof store.claimTx !== 'function') fail('MARKET_KUB_UNAVAILABLE', 'KUB payments are not available on this server', 503);
  const res = await store.claimTx(`kub:${hash}`, `market:${listingId}`);
  if (!res.ok) fail('TX_USED', 'This transaction was already used', 409);
}
