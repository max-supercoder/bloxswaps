export class NumberUtils {
  static roundDownTo(num: number, unit: number) {
    return Math.floor(num / unit) * unit;
  }
}
