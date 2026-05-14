// pronunciation.service.ts

import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatGroq } from '@langchain/groq';
import OpenAI from 'openai';

type TranscriptionResult = {
  text: string;
};

@Injectable()
export class PronunciationService implements OnModuleInit {
  private readonly logger = new Logger(PronunciationService.name);

  private llm!: ChatGroq;
  private groq!: OpenAI;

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

    // LLM via LangChain (mesmo padrão do ChatService)
    this.llm = new ChatGroq({
      model: 'openai/gpt-oss-120b',
      apiKey,
      temperature: 0.2,
    });

    // Cliente OpenAI apontando para a API da Groq
    this.groq = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });

    this.logger.log('PronunciationService initialized');
  }

  async evaluate(
    file: Express.Multer.File,
    expectedText: string,
  ) {
    try {
      // 1. Transcrição do áudio
      const transcription =
        await this.transcribeAudio(file);

      const transcript = transcription.text;

      // 2. Cálculo da pontuação
      const score = this.calculateScore(
        transcript,
        expectedText,
      );

      // 3. Feedback gerado pela LLM
      const feedback =
        await this.generateFeedback(
          transcript,
          expectedText,
          score,
        );

      return {
        success: true,
        score,
        transcript,
        expectedText,
        feedback,
      };
    } catch (error) {
      this.logger.error(
        'Pronunciation evaluation failed',
        error,
      );

      throw new InternalServerErrorException(
        'Failed to evaluate pronunciation',
      );
    }
  }

  private async transcribeAudio(
    file: Express.Multer.File,
  ): Promise<TranscriptionResult> {
    // Converte o Buffer do Node para Uint8Array,
    // que é compatível com BlobPart
    const uint8Array = new Uint8Array(file.buffer);
  
    const audioFile = new File(
      [uint8Array],
      file.originalname || 'audio.webm',
      {
        type: file.mimetype || 'audio/webm',
      },
    );
  
    const transcription =
      await this.groq.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-large-v3',
        language: 'en',
        response_format: 'json',
      });
  
    return {
      text: transcription.text,
    };
  }

  private calculateScore(
    transcript: string,
    expectedText: string,
  ): number {
    const normalize = (text: string) =>
      text
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const spokenWords = normalize(transcript).split(' ');
    const expectedWords =
      normalize(expectedText).split(' ');

    let correct = 0;

    for (let i = 0; i < expectedWords.length; i++) {
      if (spokenWords[i] === expectedWords[i]) {
        correct++;
      }
    }

    return Math.round(
      (correct / expectedWords.length) * 100,
    );
  }

  async generateFeedback(
    transcript: string,
    expectedText: string,
    score: number,
  ): Promise<string[]> {
    try {
      const response = await this.llm.invoke([
        {
          role: 'system',
          content:
            this.buildPronunciationPrompt(),
        },
        {
          role: 'user',
          content: `
Frase esperada: "${expectedText}"
Transcrição do usuário: "${transcript}"
Pontuação: ${score}
          `.trim(),
        },
      ]);

      const content = this.normalizeContent(
        response.content,
      );

      return this.parseFeedback(content);
    } catch (error) {
      this.logger.error(
        'Failed to generate pronunciation feedback',
        error,
      );

      return [
        'Continue praticando para melhorar sua pronúncia.',
      ];
    }
  }

  private buildPronunciationPrompt(): string {
    return `
Você é um avaliador de pronúncia em inglês.

Sua tarefa é comparar a frase esperada com a transcrição do usuário e retornar SOMENTE um JSON válido.

Não use markdown.
Não adicione texto antes ou depois do JSON.

Formato obrigatório:
{
  "feedback": [
    "Boa entonação na pergunta.",
    "Atenção ao som 'th' em this.",
    "Pronuncie 'give' com /g/ mais forte."
  ]
}

Regras:
- Responda em português do Brasil.
- Retorne entre 2 e 4 feedbacks curtos.
- O primeiro feedback pode ser positivo.
- Destaque sons específicos quando houver erro.
- Se a pronúncia estiver excelente, elogie e sugira apenas pequenos ajustes.
    `.trim();
  }

  private parseFeedback(content: string): string[] {
    try {
      const parsed = JSON.parse(
        this.stripJsonFence(content),
      ) as {
        feedback?: string[];
      };

      if (
        Array.isArray(parsed.feedback) &&
        parsed.feedback.length > 0
      ) {
        return parsed.feedback;
      }

      return [
        'Continue praticando para melhorar sua pronúncia.',
      ];
    } catch {
      return [
        'Continue praticando para melhorar sua pronúncia.',
      ];
    }
  }

  private stripJsonFence(content: string): string {
    return content
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  private normalizeContent(
    content: unknown,
  ): string {
    return typeof content === 'string'
      ? content
      : JSON.stringify(content);
  }
}