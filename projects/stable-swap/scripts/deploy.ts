import { ethers, run, network } from "hardhat";
import config from "../config";

async function main() {
  // Get network data from Hardhat config (see hardhat.config.ts).
  const networkName = network.name;
  // Check if the network is supported.
  if (networkName === "testnet" || networkName === "mainnet") {
    console.log(`Deploying to ${networkName} network...`);

    // Compile contracts.
    await run("compile");
    console.log("Compiled contracts...");

    const TankStableSwapFactory = await ethers.getContractFactory("TankStableSwapFactory");
    const tankStableSwapFactory = await TankStableSwapFactory.deploy(
      config.LPFactory[networkName],
      config.SwapTwoPoolDeployer[networkName],
      config.SwapThreePoolDeployer[networkName]
    );
    await tankStableSwapFactory.deployed();

    console.log("tankStableSwapFactory deployed to:", tankStableSwapFactory.address);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
