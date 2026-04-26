import { TradeStepContext } from "./trade.types";
import { TradeStep } from "./trade-step";

export class TradePipeline<In, Out> {
  private constructor(
    private readonly tradeSteps: Array<TradeStep<unknown, unknown>> = [],
  ) {}

  static create<T>(): TradePipeline<T, T> {
    return new TradePipeline<T, T>();
  }

  addStep<NextOut>(
    tradeStep: TradeStep<Out, NextOut>,
  ): TradePipeline<In, NextOut> {
    return new TradePipeline([...this.tradeSteps, tradeStep]);
  }

  async execute(input: In, context: TradeStepContext): Promise<Awaited<Out>> {
    let result: unknown = input;

    for (const step of this.tradeSteps) {
      result = await step.execute(result, context);
    }

    return result as Awaited<Out>;
  }
}
