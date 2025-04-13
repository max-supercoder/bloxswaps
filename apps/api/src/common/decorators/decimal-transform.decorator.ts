import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import Decimal from 'decimal.js';

export const DecimalTransform = () => {
  return applyDecorators(
    Type(() => String),
    Transform(
      ({ value }) => {
        if (value === null || value === undefined) {
          return null;
        }
        try {
          return new Decimal(value);
        } catch {
          return null; // or throw new Error('Invalid decimal value')
        }
      },
      { toClassOnly: true }
    )
  );
};
