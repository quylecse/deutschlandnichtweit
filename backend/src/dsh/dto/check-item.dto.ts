import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CheckItemDto {
  @IsString({ message: 'WS_INVALID_ITEM_ID' })
  @IsNotEmpty({ message: 'WS_INVALID_ITEM_ID' })
  @MaxLength(120, { message: 'WS_INVALID_ITEM_ID' })
  itemId!: string;

  @IsString({ message: 'WS_INVALID_RESPONSE' })
  @MaxLength(600, { message: 'WS_RESPONSE_TOO_LONG' })
  response!: string;
}
