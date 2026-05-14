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
import { Request } from 'express';

import { PhasesService } from './phases.service';
import { CreatePhaseDto } from './dto/create-phase.dto';
import { UpdatePhaseDto } from './dto/update-phase.dto';
import { AuthGuard } from '../auth/guards/auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

@UseGuards(AuthGuard)
@Controller('phases')
export class PhasesController {
  constructor(private readonly phasesService: PhasesService) {}

  @Post()
  create(
    @Body() createPhaseDto: CreatePhaseDto,
    @Req() req: any,
  ) {

    const userId = req.user?.sub || req.user?.id;

    return this.phasesService.create(createPhaseDto, userId);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.phasesService.findAll(req.user.id);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.findOne(
      id,
      req.user.id,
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
      req.user.id,
    );
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.phasesService.remove(
      id,
      req.user.id,
    );
  }
}