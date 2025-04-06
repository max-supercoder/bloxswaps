import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import Decimal from 'decimal.js';

export const DecimalTransform = () => {
  return applyDecorators(
    Type(() => String),
    Transform(({ value }: { value: Decimal }) => value.toString(), { toPlainOnly: true }),
    Transform(({ value }) => (value ? new Decimal(value) : null), { toClassOnly: true })
  );
};
