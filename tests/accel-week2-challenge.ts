import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { init, taskKey, taskQueueAuthorityKey } from "@helium/tuktuk-sdk";

import { AccelWeek2Challenge } from "../target/types/accel_week2_challenge";
import { SolanaGptOracle } from "./solana_gpt_oracle";
import SolanaGPT from "./solana_gpt_oracle.json";
import { GetAgentAndInteraction } from "./helpers";

describe("accel-week2-challenge", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .accelWeek2Challenge as Program<AccelWeek2Challenge>;
  const program_llm = new Program(
    SolanaGPT as anchor.Idl,
    provider,
  ) as Program<SolanaGptOracle>;

  const wallet = provider.wallet as anchor.Wallet;
  const payer = wallet.payer;

  let agentAddress: PublicKey;
  let counterAddress: PublicKey;
  let contextAddress: PublicKey;
  let interactionAddress: PublicKey;

  const queueAuthority = PublicKey.findProgramAddressSync(
    [Buffer.from("queue_authority")],
    program.programId,
  )[0];

  let taskQueueAuthority: PublicKey;
  let taskQueue: PublicKey;

  before(async () => {
    agentAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("agent")],
      program.programId,
    )[0];

    counterAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("counter")],
      program_llm.programId,
    )[0];

    contextAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("test-context")],
      program_llm.programId,
    )[0];

    interactionAddress = PublicKey.findProgramAddressSync(
      [
        Buffer.from("interaction"),
        wallet.publicKey.toBuffer(),
        contextAddress.toBuffer(),
      ],
      program_llm.programId,
    )[0];

    const tuktukSdk = await init(provider);

    taskQueue = new PublicKey("HePXay5dqbDEh4dCsqMKuCLKKLzJYYLWiJ4tgFsNJEV5");
    taskQueueAuthority = taskQueueAuthorityKey(taskQueue, queueAuthority)[0];

    const bridgeExists = await provider.connection.getAccountInfo(
      taskQueueAuthority,
    );

    if (!bridgeExists) {
      console.log("\n🔗 Initializing TukTuk bridge...");
      const txn = await tuktukSdk.methods
        .addQueueAuthorityV0()
        .accounts({
          payer: payer.publicKey,
          taskQueue: taskQueue,
          queueAuthority,
        })
        .rpc();
      console.log(`✅ Bridge initialized. Txn: ${txn}`);
    }

    console.log("\n📋 Configuration:");
    console.log("   Task Queue:", taskQueue.toBase58());
    console.log("   Queue Authority:", queueAuthority.toBase58());
    console.log("   Agent Address:", agentAddress.toBase58());
    console.log("   Program ID:", program.programId.toBase58());
  });

  xit("initializes llm agent context", async () => {
    const counter = await program_llm.account.counter.fetch(counterAddress);
    const derivedContextAddress = PublicKey.findProgramAddressSync(
      [
        Buffer.from("test-context"),
        new anchor.BN(counter.count).toArrayLike(Buffer, "le", 4),
      ],
      program_llm.programId,
    )[0];

    console.log("\n🤖 Initializing Agent:");
    console.log("   Agent Address:", agentAddress.toBase58());
    console.log("   Context Address:", derivedContextAddress.toBase58());
    console.log("   Counter Address:", counterAddress.toBase58());

    const txn = await program.methods
      .initialize()
      .accounts({
        payer: payer.publicKey,
        llmContext: derivedContextAddress,
        counter: counterAddress,
      })
      .rpc();

    console.log("✅ LLM agent initialized. Txn:", txn);
  });

  it("interacts with llm agent", async () => {
    const agentAccount = await provider.connection.getAccountInfo(agentAddress);

    if (!agentAccount) {
      throw new Error(
        `Agent account ${agentAddress.toBase58()} does not exist. Run 'initializes llm agent context' test first.`,
      );
    }

    const { agent, interactionAddress } = await GetAgentAndInteraction(
      program,
      provider,
      program_llm,
    );

    const txn = await program.methods
      .interactAgent("Tell me your opinion on the Solana blockchain")
      .accounts({
        payer: payer.publicKey,
        interaction: interactionAddress,
        contextAccount: agent.context,
      })
      .rpc();

    console.log("✅ LLM agent interacted. Txn:", txn);
  });

  it("schedules agent interaction (using tuktuk)", async () => {
    const agentAccount = await provider.connection.getAccountInfo(agentAddress);

    if (!agentAccount) {
      throw new Error(
        `Agent account ${agentAddress.toBase58()} does not exist. Run 'initializes llm agent context' test first.`,
      );
    }

    const { agent, interactionAddress: latestInteractionAddress } =
      await GetAgentAndInteraction(program, provider, program_llm);

    const tuktukProgram = await init(provider);

    const taskID = Math.floor(Date.now() / 1000) % 100;
    const taskPDA = taskKey(taskQueue, taskID)[0];

    console.log("\n⏰ Scheduling Task:");
    console.log("   Task ID:", taskID);
    console.log("   Task PDA:", taskPDA.toBase58());
    console.log("   Context Account:", agent.context.toBase58());

    const sig = await program.methods
      .schedule("Tell me your opinion on the Solana blockchain", taskID)
      .accountsPartial({
        payer: payer.publicKey,
        interaction: latestInteractionAddress,
        agent: agentAddress,
        contextAccount: agent.context,
        taskQueue,
        taskQueueAuthority,
        task: taskPDA,
        queueAuthority,
        systemProgram: SystemProgram.programId,
        tuktukProgram: tuktukProgram.programId,
      })
      .rpc();

    console.log("✅ Agent interaction scheduled. Txn:", sig);
  });
});
