import { IsInt, IsObject, Min } from 'class-validator';

export class CheckPracticeTextDto {
  @IsInt()
  @Min(1)
  textIndex!: number;

  @IsObject()
  answers!: Record<string, string>;
}
