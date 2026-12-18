import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DshService } from './dsh.service.js';
import { CheckItemDto } from './dto/check-item.dto.js';
import { SubmitSetDto } from './dto/submit-set.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

const VALID_LEVELS = new Set(['A2', 'B1', 'B2', 'C1']);

@Controller('dsh')
@UseGuards(JwtAuthGuard)
export class DshController {
  constructor(private readonly dshService: DshService) {}

  @Get('overview')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getOverview(@CurrentUser('id') userId?: string) {
    return await this.dshService.getOverview(userId);
  }

  @Get('chapters/:chapterId')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getChapterDetail(
    @Param('chapterId') chapterId: string,
    @CurrentUser('id') userId?: string,
  ) {
    return await this.dshService.getChapterDetail(chapterId, userId);
  }

  @Get('sets')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async listExerciseSets(
    @Query('chapter') chapter?: string,
    @Query('level') level?: string,
    @Query('type') type?: string,
    @CurrentUser('id') userId?: string,
  ) {
    const safeLevel = level && VALID_LEVELS.has(level) ? level : undefined;
    return await this.dshService.listExerciseSets(
      { chapter, level: safeLevel, type },
      userId,
    );
  }

  @Get('sets/:setId')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getPublicExerciseSet(@Param('setId') setId: string) {
    return await this.dshService.getPublicExerciseSet(setId);
  }

  @Post('check-item')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async checkSingleItem(
    @Body() dto: CheckItemDto,
    @CurrentUser('id') userId?: string,
    @Ip() ip?: string,
  ) {
    return await this.dshService.checkSingleItem(
      dto.itemId,
      dto.response,
      userId,
      ip ?? 'guest',
    );
  }

  @Post('sets/:setId/submit')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async submitExerciseSet(
    @Param('setId') setId: string,
    @Body() dto: SubmitSetDto,
    @CurrentUser('id') userId?: string,
    @Ip() ip?: string,
  ) {
    return await this.dshService.submitExerciseSet(
      setId,
      dto.responses,
      userId,
      ip ?? 'guest',
    );
  }
}
