import { Giveaway } from "@bloxswaps/database";
import { Job } from "bullmq";

export interface GiveawayDrawJobData {
  giveawayId: Giveaway["id"];
}

export type GiveawayDrawJob = Job<GiveawayDrawJobData, void, "draw">;

export type GiveawayJob = GiveawayDrawJob;
