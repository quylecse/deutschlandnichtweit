import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DshController } from './dsh.controller.js';
import { DshRepository } from './dsh.repository.js';
import { DshService } from './dsh.service.js';

@Module({
  imports: [AuthModule],
  controllers: [DshController],
  providers: [DshRepository, DshService],
  exports: [DshService],
})
export class DshModule {}
