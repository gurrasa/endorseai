"use client";
import Link from "next/link";
import { useFetchNativeCurrencyPrice } from "@scaffold-ui/hooks";
import { hardhat } from "viem/chains";
import { SwitchTheme } from "~~/components/SwitchTheme";
import styles from "~~/components/endorseai/Endorse.module.css";
import { Faucet } from "~~/components/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

export const Footer = () => {
  const { targetNetwork } = useTargetNetwork();
  const { price } = useFetchNativeCurrencyPrice();
  return (
    <footer className={styles.bar}>
      <Link href="/">EndorseAI / Home</Link>
      <nav aria-label="Tools" className="flex items-center gap-5">
        {price > 0 && (
          <span className="font-mono text-xs">
            {targetNetwork.nativeCurrency.symbol} ${price.toFixed(2)}
          </span>
        )}
        {targetNetwork.id === hardhat.id && (
          <>
            <Faucet />
            <Link href="/blockexplorer">Block explorer ↗</Link>
          </>
        )}
        <Link href="/debug">Debug contracts ↗</Link>
        <SwitchTheme className="" />
      </nav>
    </footer>
  );
};
