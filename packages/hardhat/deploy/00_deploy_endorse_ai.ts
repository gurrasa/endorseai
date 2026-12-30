import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    await env.deploy("EndorseAI", {
      account: deployer,
      artifact: artifacts.EndorseAI,
      args: [],
    });
  },
  { tags: ["EndorseAI"] },
);
