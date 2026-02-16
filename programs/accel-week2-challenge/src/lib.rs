#![allow(deprecated)]
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;

mod constants;
mod instructions;
mod state;

use instructions::*;

declare_id!("XaLusbhmtTL1cRv4bnexyEAPCVne8kXiqsDBc1rWkBY");

#[program]
pub mod accel_week2_challenge {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        ctx.accounts.initialize()
    }

    pub fn interact_agent(ctx: Context<InteractAgent>, text: String) -> Result<()> {
        ctx.accounts.interact_agent(text)
    }

    pub fn callback_from_agent(ctx: Context<CallbackFromAgent>, response: String) -> Result<()> {
        ctx.accounts.callback_from_agent(response)
    }

    pub fn schedule(ctx: Context<Schedule>, text: String, task_id: u16) -> Result<()> {
        ctx.accounts.schedule(text, task_id, ctx.bumps)
    }
}
