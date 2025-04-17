export function applyDecorators(...decorators: PropertyDecorator[]): PropertyDecorator {
  return function (
    target: object,
    propertyKey: string | symbol,
    _?: TypedPropertyDescriptor<any>
  ): void {
    for (const decorator of decorators) {
      decorator(target, propertyKey);
    }
  };
}
