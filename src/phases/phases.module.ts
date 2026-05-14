import { Module } from '@nestjs/common';
import { PhasesService } from './phases.service';
import { PhasesController } from './phases.controller';
import { PhraseDifficultyService } from './service/phrase-difficulty.service';

@Module({
  controllers: [PhasesController],
  providers: [
    PhasesService,
    PhraseDifficultyService,
  ],
})
export class PhasesModule {}