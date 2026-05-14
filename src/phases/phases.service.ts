// src/phases/phases.service.ts

import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma, PhraseDifficulty } from '@prisma/client';

import { CreatePhaseDto } from './dto/create-phase.dto';
import { UpdatePhaseDto } from './dto/update-phase.dto';
import { PhraseDifficultyService } from './service/phrase-difficulty.service';

@Injectable()
export class PhasesService {
  constructor(private readonly prisma: PrismaService, private readonly phraseDifficultyService: PhraseDifficultyService,) {}

  async create(createPhaseDto: CreatePhaseDto, userId: string) {
    if (!userId) {
      throw new BadRequestException('Usuário não autenticado.');
    }
  
    const difficulty =
      createPhaseDto.difficulty ??
      (await this.phraseDifficultyService.classify(
        createPhaseDto.text,
      ));
  
    return this.prisma.phrase.create({
      data: {
        text: createPhaseDto.text,
        difficulty,
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });
  }

  async findAll(userId: string) {
    return this.prisma.phrase.findMany({
      where: {
        userId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string, userId: string) {
    const phrase = await this.prisma.phrase.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!phrase) {
      throw new NotFoundException('Frase não encontrada.');
    }

    return phrase;
  }

  async update(
    id: string,
    updatePhaseDto: UpdatePhaseDto,
    userId: string,
  ) {
    await this.findOne(id, userId);

    return this.prisma.phrase.update({
      where: {
        id,
      },
      data: {
        ...updatePhaseDto,
      },
    });
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId);

    await this.prisma.phrase.delete({
      where: {
        id,
      },
    });

    return {
      message: 'Frase removida com sucesso.',
    };
  }
}