import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from '../auth/guards/auth.guard';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request.type';
import { ChatService } from './chat.service';
import { AnalyzeSentenceDto } from './dto/analyze-sentence.dto';
import { QueryDTO } from './dto/query.dto';

@Controller('chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.chatService.findAll(request.user.sub);
  }

  @Get('history/:id')
  findHistoryByRoute(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.chatService.findHistory(id, request.user.sub);
  }

  @Get(':id/history')
  findHistory(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.chatService.findHistory(id, request.user.sub);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.chatService.findOne(id, request.user.sub);
  }

  @Post('analyze-sentence')
  @HttpCode(HttpStatus.OK)
  analyzeSentence(@Body() body: AnalyzeSentenceDto) {
    return this.chatService.analyzeSentence(body.sentence);
  }

  @Post('query')
  @HttpCode(HttpStatus.OK)
  async query(@Body() body: QueryDTO, @Req() request: AuthenticatedRequest) {
    return this.chatService.query({
      question: body.question,
      chatId: body.chatId,
      userId: request.user.sub,
    });
  }
}
