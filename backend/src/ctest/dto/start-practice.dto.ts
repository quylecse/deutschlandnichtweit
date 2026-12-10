import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class StartPracticeDto {
  @IsOptional()
  @IsString()
  topicSlug?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  minDifficulty?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  maxDifficulty?: number;

  @IsOptional()
  @IsIn([1, 2, 4])
  count?: 1 | 2 | 4;
}
