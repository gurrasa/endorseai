import { CompanyDashboard } from "./_components/CompanyDashboard";
import type { NextPage } from "next";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Company",
  description: "Find athletes and send endorsement offers with escrowed payment",
});

const CompanyPage: NextPage = () => {
  return <CompanyDashboard />;
};

export default CompanyPage;
