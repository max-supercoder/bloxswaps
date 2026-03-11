import { IsDefined, IsNumber } from "class-validator";

export class IncrementUserBalanceRequestDto {
  @IsDefined()
  @IsNumber()
  siteBalanceIncrement: number;
}
