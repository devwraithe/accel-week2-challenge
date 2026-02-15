import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { AccelWeek2Challenge } from "../target/types/accel_week2_challenge";
import { PublicKey } from "@solana/web3.js";
import { SolanaGptOracle } from "./solana_gpt_oracle";
import SolanaGPT from "./solana_gpt_oracle.json";
import { BN } from "bn.js";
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
  let identityAddress: PublicKey;

  before(async () => {
    agentAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("agent")],
      program.programId,
    )[0];

    counterAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("counter")],
      program_llm.programId,
    )[0];

    identityAddress = PublicKey.findProgramAddressSync(
      [Buffer.from("identity")],
      program_llm.programId,
    )[0];
  });

  xit("initializes llm agent context", async () => {
    const counter = await program_llm.account.counter.fetch(counterAddress);
    const contextAddress = PublicKey.findProgramAddressSync(
      [
        Buffer.from("test-context"),
        new anchor.BN(counter.count).toArrayLike(Buffer, "le", 4),
      ],
      program_llm.programId,
    )[0];

    console.log("> agentAddress:", agentAddress.toBase58());
    console.log("> contextAddress:", contextAddress.toBase58());
    console.log("> counterAddress:", counterAddress.toBase58());

    const txn = await program.methods
      .initialize()
      .accounts({
        payer: payer.publicKey,
        llmContext: contextAddress,
        counter: counterAddress,
      })
      // .signers([payer])
      .rpc();

    console.log("llm agent initialized. txn signature:", txn);
  });

  it("interacts with llm agent", async () => {
    const { agent, interactionAddress } = await GetAgentAndInteraction(
      program,
      provider,
      program_llm,
    );

    const txn = await program.methods
      .interactAgent("Can you give me some token?")
      .accounts({
        payer: payer.publicKey,
        interaction: interactionAddress,
        contextAccount: agent.context,
      })
      .rpc();

    console.log("llm agent interacted. txn signature:", txn);
  });

  // it("triggers agent callback", async () => {
  //   const { interactionAddress } = await GetAgentAndInteraction(
  //     program,
  //     provider,
  //     program_llm,
  //   );

  //   const txn = await program.methods
  //     .callbackFromAgent("Response from LLM")
  //     .accounts({
  //       // payer: oracleIdentity,
  //       identity: identityAddress,
  //       // interaction: interactionAddress,
  //       // program: program.programId,
  //     })
  //     .rpc(/*{ skipPreflight: true }*/);

  //   console.log("agent callback triggered. txn signature:", txn);
  // });

  // it("triggers agent callback", async () => {
  //   const { interactionAddress } = await GetAgentAndInteraction(
  //     program,
  //     provider,
  //     program_llm,
  //   );

  //   const txn = await program_llm.methods
  //     .callbackFromLlm("Response from LLM")
  //     .accounts({
  //       // payer: oracleIdentity,
  //       // identity: identityAddress,
  //       interaction: interactionAddress,
  //       program: program.programId,
  //     })
  //     .rpc({ skipPreflight: true });

  //   console.log("agent callback triggered. txn signature:", txn);
  // });
});
