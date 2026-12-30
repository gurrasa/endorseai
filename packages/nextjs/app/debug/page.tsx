import { DebugContracts } from "./_components/DebugContracts";
import type { NextPage } from "next";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Debug Contracts",
  description: "Inspect and interact with deployed EndorseAI contracts.",
});

const Debug: NextPage = () => {
  return (
    <>
      <h1 className="tool-heading">Debug contracts</h1>
      <DebugContracts />{" "}
    </>
  );
};

export default Debug;
