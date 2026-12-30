"use client";

import { useMemo } from "react";
import { formatEther } from "viem";
import { useScaffoldEventHistory, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { formatTimestamp } from "~~/utils/endorseai";
import { getBlockExplorerTxLink } from "~~/utils/scaffold-eth";

type HistoryRow = {
  offerId: bigint;
  label: string;
  detail: string;
  blockNumber: bigint;
  logIndex: number;
  timestamp?: bigint;
  txHash: string;
};

type LogBase = {
  blockNumber: bigint;
  logIndex: number;
  transactionHash: string;
  blockData: { timestamp: bigint } | null;
};

const toRow = (log: LogBase, offerId: bigint, label: string, detail = ""): HistoryRow => ({
  offerId,
  label,
  detail,
  blockNumber: log.blockNumber,
  logIndex: log.logIndex,
  timestamp: log.blockData?.timestamp,
  txHash: log.transactionHash,
});

const LABEL_BADGES: Record<string, string> = {
  Created: "badge-info",
  Accepted: "badge-success",
  Rejected: "badge-error",
  Withdrawn: "badge-ghost",
  Claimed: "badge-primary",
  Revoked: "badge-warning",
};

export const AgreementHistory = ({ offerIds }: { offerIds?: readonly bigint[] }) => {
  const { targetNetwork } = useTargetNetwork();
  const common = { contractName: "EndorseAI", watch: true, blockData: true } as const;

  const { data: created, isLoading } = useScaffoldEventHistory({ ...common, eventName: "OfferCreated" });
  const { data: accepted } = useScaffoldEventHistory({ ...common, eventName: "OfferAccepted" });
  const { data: rejected } = useScaffoldEventHistory({ ...common, eventName: "OfferRejected" });
  const { data: withdrawn } = useScaffoldEventHistory({ ...common, eventName: "OfferWithdrawn" });
  const { data: claimed } = useScaffoldEventHistory({ ...common, eventName: "Claimed" });
  const { data: revoked } = useScaffoldEventHistory({ ...common, eventName: "LicenceRevoked" });

  const rows = useMemo(() => {
    const mine = new Set((offerIds ?? []).map(id => id.toString()));
    const all: HistoryRow[] = [
      ...(created ?? []).map(log =>
        toRow(log, log.args.id ?? 0n, "Created", `${formatEther(log.args.amount ?? 0n)} ETH in escrow`),
      ),
      ...(accepted ?? []).map(log => toRow(log, log.args.id ?? 0n, "Accepted")),
      ...(rejected ?? []).map(log =>
        toRow(log, log.args.id ?? 0n, "Rejected", `${formatEther(log.args.refund ?? 0n)} ETH refunded`),
      ),
      ...(withdrawn ?? []).map(log =>
        toRow(log, log.args.id ?? 0n, "Withdrawn", `${formatEther(log.args.refund ?? 0n)} ETH refunded`),
      ),
      ...(claimed ?? []).map(log =>
        toRow(log, log.args.id ?? 0n, "Claimed", `${formatEther(log.args.amount ?? 0n)} ETH paid to athlete`),
      ),
      ...(revoked ?? []).map(log =>
        toRow(
          log,
          log.args.id ?? 0n,
          "Revoked",
          `${formatEther(log.args.payout ?? 0n)} ETH to athlete, ${formatEther(log.args.refund ?? 0n)} ETH to company`,
        ),
      ),
    ];

    return all
      .filter(row => mine.has(row.offerId.toString()))
      .sort((a, b) =>
        a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1,
      );
  }, [offerIds, created, accepted, rejected, withdrawn, claimed, revoked]);

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body">
        <h2 className="card-title">Agreement history</h2>
        {isLoading ? (
          <p>Loading history...</p>
        ) : rows.length === 0 ? (
          <p className="opacity-70">No events yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Offer</th>
                  <th>Event</th>
                  <th>Details</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const txLink = getBlockExplorerTxLink(targetNetwork.id, row.txHash);
                  return (
                    <tr key={`${row.txHash}-${row.logIndex}`}>
                      <td className="whitespace-nowrap">
                        {row.timestamp ? formatTimestamp(row.timestamp) : `Block ${row.blockNumber}`}
                      </td>
                      <td>#{row.offerId.toString()}</td>
                      <td>
                        <span className={`badge ${LABEL_BADGES[row.label]}`}>{row.label}</span>
                      </td>
                      <td>{row.detail}</td>
                      <td>
                        {txLink && (
                          <a className="link" href={txLink} target="_blank" rel="noreferrer">
                            Tx
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
