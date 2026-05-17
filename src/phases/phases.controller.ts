import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  UseGuards,
} from '@nestjs/common';

import { PhasesService } from './phases.service';
import { CreatePhaseDto } from './dto/create-phase.dto';
import { UpdatePhaseDto } from './dto/update-phase.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request.type';

@UseGuards(AuthGuard)
@Controller('phases')
export class PhasesController {
  constructor(private readonly phasesService: PhasesService) {}

  @Post()
  create(
    @Body() createPhaseDto: CreatePhaseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.create(
      createPhaseDto,
      req.user.sub,
    );
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.phasesService.findAll(req.user.sub);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.findOne(
      id,
      req.user.sub,
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updatePhaseDto: UpdatePhaseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.update(
      id,
      updatePhaseDto,
      req.user.sub,
    );
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.remove(
      id,
      req.user.sub,
    );
  }
}