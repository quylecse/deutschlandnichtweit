import {
  IsIn,
  IsInt,
  IsObject,
  Max,
  Min,
} from 'class-validator';
import type { AttemptMode } from '../types/ctest.interface.js';

export class SubmitAttemptDto {
  @IsIn(['exam', 'practice'])
  mode!: AttemptMode;

  @IsInt()
  @Min(0)
  @Max(14400)
  durationSeconds!: number;

  @IsObject()
  answers!: Record<string, Record<string, string>>;
}
