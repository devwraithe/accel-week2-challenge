import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { SolanaGptOracle } from "./solana_gpt_oracle";
import { PublicKey } from "@solana/web3.js";
import { AccelWeek2Challenge } from "../target/types/accel_week2_challenge";

export async function GetAgentAndInteraction(
  program: Program<AccelWeek2Challenge>,
  provider: AnchorProvider,
  program_llm: Program<SolanaGptOracle>,
) {
  const agentAddress = PublicKey.findProgramAddressSync(
    [Buffer.from("agent")],
    program.programId,
  )[0];

  const agent = await program.account.agent.fetch(agentAddress);

  // Interaction Address
  const interactionAddress = PublicKey.findProgramAddressSync(
    [
      Buffer.from("interaction"),
      provider.wallet.publicKey.toBuffer(),
      agent.context.toBuffer(),
    ],
    program_llm.programId,
  )[0];
  return { agent, interactionAddress };
}
