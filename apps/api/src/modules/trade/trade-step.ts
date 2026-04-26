export abstract class TradeStep<In, Out> {
  abstract execute(input: In): Out | Promise<Out>;
}
