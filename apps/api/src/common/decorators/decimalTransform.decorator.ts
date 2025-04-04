import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import Decimal from 'decimal.js';

export const DecimalTransform = () => {
  return applyDecorators(
    Type(() => Decimal),
    Transform(
      ({ value }: { value: Decimal }) => {
        console.log(value);
        return value.toString();
      },
      { toPlainOnly: true }
    ),
    Transform(
      ({ value }) => {
        return value ? new Decimal(value) : null;
      },
      { toClassOnly: true }
    )
  );
};
