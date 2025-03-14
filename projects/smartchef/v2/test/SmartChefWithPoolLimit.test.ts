import { parseEther } from "ethers/lib/utils";
import { artifacts, contract } from "hardhat";
import { assert } from "chai";
import { BN, expectEvent, expectRevert, time, constants } from "@openzeppelin/test-helpers";
import { parse } from "dotenv";
import exp = require("constants");
import { describe } from "mocha";

const SmartChefFactory = artifacts.require("./SmartChefFactory");
const SmartChefInitializable = artifacts.require("./SmartChefInitializable");
const MockERC20 = artifacts.require("./test/MockERC20");
const MockERC721 = artifacts.require("./test/MockERC721");
const TankProfile = artifacts.require("./test/MockTankProfile");

contract("Smart Chef Pool Limit Per User", ([alice, bob, carol, david, erin, ...accounts]) => {
  let blockNumber;
  let startBlock;
  let endBlock;

  let poolLimitPerUser = parseEther("100");
  let numberBlocksForUserLimit = 25;
  let rewardPerBlock = parseEther("10");

  // Contracts
  let fakeCake, mockCAKE, mockPT, smartChef, smartChefFactory, mockTankBunnies, tankProfile;
  let DEFAULT_ADMIN_ROLE, NFT_ROLE, POINT_ROLE, SPECIAL_ROLE;

  // Generic result variable
  let result: any;

  before(async () => {
    blockNumber = await time.latestBlock();
    startBlock = new BN(blockNumber).add(new BN(100));
    endBlock = new BN(blockNumber).add(new BN(500));

    mockCAKE = await MockERC20.new("Mock CAKE", "CAKE", parseEther("1000000"), {
      from: alice,
    });

    mockPT = await MockERC20.new("Mock Pool Token 1", "PT1", parseEther("4000"), {
      from: alice,
    });

    // Fake $Cake Token
    fakeCake = await MockERC20.new("FakeSwap", "Fake", parseEther("100"), { from: alice });

    smartChefFactory = await SmartChefFactory.new({ from: alice });

    // Tank Bunnies / Profile setup
    mockTankBunnies = await MockERC721.new("Tank Bunnies", "PB", { from: alice });
    tankProfile = await TankProfile.new(mockCAKE.address, parseEther("2"), parseEther("1"), parseEther("2"), {
      from: alice,
    });

    await tankProfile.addTeam("1st Team", "Be a Chef!", { from: alice });
    await tankProfile.addNftAddress(mockTankBunnies.address, { from: alice });

    DEFAULT_ADMIN_ROLE = await tankProfile.DEFAULT_ADMIN_ROLE();
    NFT_ROLE = await tankProfile.NFT_ROLE();
    POINT_ROLE = await tankProfile.POINT_ROLE();
    SPECIAL_ROLE = await tankProfile.SPECIAL_ROLE();

    result = await tankProfile.grantRole(POINT_ROLE, carol, {
      from: alice,
    });

    expectEvent(result, "RoleGranted", {
      role: POINT_ROLE,
      account: carol,
      sender: alice,
    });
  });

  describe("SMART CHEF #2 - WITH POOL LIMIT AND PANCAKE PROFILE", async () => {
    it("Deploy pool with SmartChefFactory", async () => {
      result = await smartChefFactory.deployPool(
        mockCAKE.address,
        mockPT.address,
        rewardPerBlock,
        startBlock,
        endBlock,
        poolLimitPerUser,
        numberBlocksForUserLimit,
        tankProfile.address,
        true,
        1000,
        alice
      );

      const poolAddress = result.receipt.logs[2].args[0];

      expectEvent(result, "NewSmartChefContract", { smartChef: poolAddress });

      smartChef = await SmartChefInitializable.at(poolAddress);

      await mockPT.transfer(smartChef.address, parseEther("1000"), { from: alice });
    });

    it("User deposit when user points is lower than threshold", async () => {
      await mockCAKE.mintTokens(parseEther("1000"), { from: bob });
      await mockCAKE.approve(smartChef.address, parseEther("1000"), {
        from: bob,
      });
      await mockTankBunnies.mint({ from: bob });
      await mockTankBunnies.setApprovalForAll(tankProfile.address, true, { from: bob });
      await mockCAKE.approve(tankProfile.address, constants.MAX_UINT256, { from: bob });
      await tankProfile.createProfile("1", mockTankBunnies.address, "0", { from: bob });
      await expectRevert(
        smartChef.deposit(parseEther("0"), { from: bob }),
        "Deposit: User is not get enough user points"
      );
      assert.equal(String(await smartChef.pendingReward(bob)), "0");
    });

    it("User deposit after increase some user points", async () => {
      await tankProfile.increaseUserPoints(bob, 1000, 1, { from: carol });

      result = await smartChef.deposit(parseEther("100"), { from: bob });
      expectEvent(result, "Deposit", { user: bob, amount: String(parseEther("100")) });
    });

    it("User deposit after remove some user points and it is not enough for threshold", async () => {
      await tankProfile.removeUserPoints(bob, 200, { from: carol });

      await time.advanceBlockTo(startBlock.add(new BN(25)));

      await expectRevert(
        smartChef.deposit(parseEther("50"), { from: bob }),
        "Deposit: User is not get enough user points"
      );
      assert.equal(String(await smartChef.pendingReward(bob)), parseEther("260").toString());
    });
  });
});
