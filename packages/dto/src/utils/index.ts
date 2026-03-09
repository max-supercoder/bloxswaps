export function applyDecorators(
  ...decorators: PropertyDecorator[]
): PropertyDecorator {
  return (
    target: object,
    propertyKey: string | symbol,
    _?: TypedPropertyDescriptor<unknown>,
  ): void => {
    for (const decorator of decorators) {
      decorator(target, propertyKey);
    }
  };
}
