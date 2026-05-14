// src/phases/services/phrase-difficulty.service.ts

import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatGroq } from '@langchain/groq';
import { PhraseDifficulty } from '@prisma/client';

@Injectable()
export class PhraseDifficultyService implements OnModuleInit {
  private readonly logger = new Logger(PhraseDifficultyService.name);
  private llm!: ChatGroq;

  constructor(
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>('GROQ_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException(
        'GROQ_KEY is not defined',
      );
    }

    // Mesma estrutura utilizada no ChatService
    this.llm = new ChatGroq({
      model: 'openai/gpt-oss-120b',
      apiKey,
      temperature: 0,
      maxRetries: 2,
    });

    this.logger.log('PhraseDifficultyService initialized');
  }

  async classify(text: string): Promise<PhraseDifficulty> {
    try {
      const response = await this.llm.invoke([
        {
          role: 'system',
          content: this.buildSystemPrompt(),
        },
        {
          role: 'user',
          content: text,
        },
      ]);

      const raw = this.normalizeContent(response.content)
        .trim()
        .toUpperCase();

      this.logger.log(`Frase: ${text}`);
      this.logger.log(`Resposta da IA: ${raw}`);

      // Parse tolerante
      if (raw.includes('EASY')) {
        return PhraseDifficulty.EASY;
      }

      if (raw.includes('HARD')) {
        return PhraseDifficulty.HARD;
      }

      if (raw.includes('MEDIUM')) {
        return PhraseDifficulty.MEDIUM;
      }

      this.logger.warn(
        `Resposta inesperada da IA: ${raw}. Usando MEDIUM.`,
      );

      return PhraseDifficulty.MEDIUM;
    } catch (error) {
      this.logger.error(
        'Failed to classify phrase difficulty',
        error,
      );

      // Fallback seguro
      return PhraseDifficulty.MEDIUM;
    }
  }

  private buildSystemPrompt(): string {
    return `
You are an English teacher for Brazilian Portuguese speakers.

Your task is to classify the difficulty of an English sentence.

Return ONLY one of these exact values:

EASY
MEDIUM
HARD

Difficulty rules:

- EASY:
  - Very common vocabulary
  - Simple present/past
  - Short sentences
  - No idioms or complex structures

- MEDIUM:
  - Intermediate vocabulary
  - Modal verbs, conditionals, phrasal verbs
  - Slightly longer sentences

- HARD:
  - Advanced vocabulary
  - Idiomatic expressions
  - Complex grammar
  - Subordinate clauses

Examples:

"Hello." -> EASY
"I have two brothers." -> EASY
"Could you help me with this?" -> MEDIUM
"I've been trying to figure this out." -> MEDIUM
"If I had known, I would have told you." -> HARD
"Despite the unexpected circumstances, we managed to finish." -> HARD

IMPORTANT:
- Do not explain.
- Do not add punctuation.
- Do not use markdown.
- Return only EASY, MEDIUM, or HARD.
    `.trim();
  }

  private normalizeContent(content: unknown): string {
    if (typeof content === 'string') {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((item: any) =>
          typeof item?.text === 'string'
            ? item.text
            : JSON.stringify(item),
        )
        .join(' ');
    }

    return JSON.stringify(content);
  }
}