import { AthleteDashboard } from "./_components/AthleteDashboard";
import type { NextPage } from "next";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Athlete",
  description: "Register, publish your images and manage your endorsement offers",
});

const AthletePage: NextPage = () => {
  return <AthleteDashboard />;
};

export default AthletePage;
