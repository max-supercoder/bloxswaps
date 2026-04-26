import { TradeStepContext } from "./trade.types";

export abstract class TradeStep<In, Out> {
  abstract execute(input: In, context: TradeStepContext): Out | Promise<Out>;
}
