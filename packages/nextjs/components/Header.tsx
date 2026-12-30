"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hardhat } from "viem/chains";
import { useAccount } from "wagmi";
import styles from "~~/components/endorseai/Endorse.module.css";
import { FaucetButton, RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

export const Header = () => {
  const path = usePathname();
  const { address } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.brand}>
        EndorseAI
      </Link>
      <nav aria-label="Main" className="flex items-center gap-5">
        <Link href="/athlete" aria-current={path === "/athlete" ? "page" : undefined}>
          Athlete
        </Link>
        <Link href="/company" aria-current={path === "/company" ? "page" : undefined}>
          Company
        </Link>
      </nav>
      {(address || !["/athlete", "/company"].includes(path)) && (
        <div className="flex max-w-full items-center flex-wrap gap-2">
          <RainbowKitCustomConnectButton />
          {targetNetwork.id === hardhat.id && <FaucetButton />}
        </div>
      )}
    </header>
  );
};
