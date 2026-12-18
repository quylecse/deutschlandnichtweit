import { IsObject } from 'class-validator';

export class SubmitSetDto {
  @IsObject({ message: 'WS_INVALID_RESPONSES' })
  responses!: Record<string, string>;
}
