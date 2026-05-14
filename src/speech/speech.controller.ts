import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard } from '../auth/guards/auth.guard';
import { TextToSpeechDto } from './dto/text-to-speech.dto';
import { SpeechService } from './speech.service';

@Controller('speech')
@UseGuards(AuthGuard)
export class SpeechController {
  constructor(private readonly speechService: SpeechService) {}

  @Post('text-to-speech')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'audio/mpeg')
  @Header('Cache-Control', 'no-store')
  async textToSpeech(
    @Body() body: TextToSpeechDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const audio = await this.speechService.textToSpeech(body.text, {
      lang: body.lang,
      slow: body.slow,
    });

    response.set({
      'Content-Length': audio.length,
      'Content-Disposition': 'inline; filename="speech.mp3"',
    });

    return new StreamableFile(audio);
  }
}
