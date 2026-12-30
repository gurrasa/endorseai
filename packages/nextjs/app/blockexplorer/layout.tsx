import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Block Explorer",
  description: "Inspect local blocks, transactions and addresses.",
});

const BlockExplorerLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <>
      <h1 className="tool-heading">Block explorer</h1>
      {children}
    </>
  );
};

export default BlockExplorerLayout;
