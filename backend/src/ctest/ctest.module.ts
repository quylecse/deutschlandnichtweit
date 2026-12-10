import { Module } from '@nestjs/common';
import { CtestController } from './ctest.controller.js';
import { CtestService } from './ctest.service.js';
import { CtestRepository } from './ctest.repository.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [CtestController],
  providers: [CtestService, CtestRepository],
  exports: [CtestService, CtestRepository],
})
export class CtestModule {}
