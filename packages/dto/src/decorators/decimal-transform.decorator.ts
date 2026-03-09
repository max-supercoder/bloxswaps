import { Transform, Type } from "class-transformer";
import Decimal from "decimal.js";
import { applyDecorators } from "../utils";

export const DecimalTransform = () => {
  return applyDecorators(
    Type(() => String),
    Transform(
      ({ value }) => {
        if (!value) return null;
        try {
          return new Decimal(value);
        } catch {
          return null; // or throw new Error('Invalid decimal value')
        }
      },
      { toClassOnly: true },
    ),
  );
};
