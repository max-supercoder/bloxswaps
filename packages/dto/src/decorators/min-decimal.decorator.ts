import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from "class-validator";
import Decimal from "decimal.js";

export function MinDecimal(
  min: number | string,
  validationOptions?: ValidationOptions,
) {
  const minDecimal = new Decimal(min);

  return (object: object, propertyName: string) => {
    registerDecorator({
      name: "minDecimal",
      target: object.constructor,
      propertyName,
      constraints: [minDecimal],
      options: {
        message: `${propertyName} must not be less than ${minDecimal}`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments) {
          return value instanceof Decimal && value.gte(minDecimal);
        },
      },
    });
  };
}
