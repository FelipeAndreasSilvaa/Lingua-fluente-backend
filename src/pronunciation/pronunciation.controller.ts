// pronunciation.controller.ts
import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { PronunciationService } from './pronunciation.service';

@Controller('pronunciation')
export class PronunciationController {
  constructor(
    private readonly pronunciationService: PronunciationService,
  ) {}

  @Post('evaluate')
  @UseInterceptors(
    FileInterceptor('audio', {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
      },
    }),
  )
  async evaluate(
    @UploadedFile() file: Express.Multer.File,
    @Body('expectedText') expectedText: string,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Audio file is required.',
      );
    }

    if (!expectedText?.trim()) {
      throw new BadRequestException(
        'expectedText is required.',
      );
    }

    return this.pronunciationService.evaluate(
      file,
      expectedText.trim(),
    );
  }
}