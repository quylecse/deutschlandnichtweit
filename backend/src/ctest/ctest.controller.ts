import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CtestService } from './ctest.service.js';
import { SubmitAttemptDto } from './dto/submit-attempt.dto.js';
import { StartPracticeDto } from './dto/start-practice.dto.js';
import { CheckPracticeTextDto } from './dto/check-practice-text.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { ExamProfile } from './types/ctest.interface.js';

const VALID_PROFILES: ReadonlySet<string> = new Set([
  'frankfurt_5x25',
  'muenchen_3x25',
  'hannover_4x25',
  'leipzig_2x50',
]);

@Controller('ctest')
@UseGuards(JwtAuthGuard)
export class CtestController {
  constructor(private readonly ctestService: CtestService) {}

  @Get('sets')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getExamSets(
    @CurrentUser('id') userId: string,
    @Query('profile') profile?: string,
  ) {
    const safeProfile =
      profile && VALID_PROFILES.has(profile)
        ? (profile as ExamProfile)
        : undefined;
    return await this.ctestService.getExamCatalog(userId, safeProfile);
  }

  @Get('sets/:setId')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async startExamSet(
    @CurrentUser() user: AuthenticatedUser,
    @Param('setId') setId: string,
  ) {
    return await this.ctestService.startExamSet(user.id, user.email, setId);
  }

  @Post('sets/:setId/submit')
  @HttpCode(HttpStatus.CREATED)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async submitAttempt(
    @CurrentUser('id') userId: string,
    @Param('setId') setId: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    return await this.ctestService.submitAttempt(userId, setId, dto);
  }

  @Get('practice/filters')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getPracticeFilters() {
    return await this.ctestService.getPracticeFilters();
  }

  @Post('practice/start')
  @HttpCode(HttpStatus.CREATED)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async startRandomPractice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartPracticeDto,
  ) {
    return await this.ctestService.startRandomPractice(
      user.id,
      user.email,
      dto,
    );
  }

  @Post('practice/:practiceId/check-text')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async checkPracticeText(
    @CurrentUser('id') userId: string,
    @Param('practiceId') practiceId: string,
    @Body() dto: CheckPracticeTextDto,
  ) {
    return await this.ctestService.checkPracticeText(userId, practiceId, dto);
  }

  @Post('practice/:practiceId/submit')
  @HttpCode(HttpStatus.CREATED)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async submitPracticeAttempt(
    @CurrentUser('id') userId: string,
    @Param('practiceId') practiceId: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    return await this.ctestService.submitPracticeAttempt(
      userId,
      practiceId,
      dto,
    );
  }

  @Get('history')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getHistory(@CurrentUser('id') userId: string) {
    return await this.ctestService.getUserOverview(userId);
  }

  @Get('attempts/:attemptId')
  @HttpCode(HttpStatus.OK)
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  @Header('Cache-Control', 'private, no-store, no-cache, must-revalidate')
  async getAttemptDetail(
    @CurrentUser('id') userId: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    return await this.ctestService.getAttemptDetail(userId, attemptId);
  }
}
