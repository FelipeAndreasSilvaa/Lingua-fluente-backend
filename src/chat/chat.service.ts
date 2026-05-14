import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { ChatGroq } from '@langchain/groq';
import { MessageRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type QueryParams = {
  question: string;
  chatId?: string;
  userId: string;
};

type SentenceAnalysis = {
  original: string;
  correction: string;
  natural: string;
  explanation: string;
  hasCorrection: boolean;
};

@Injectable()
export class ChatService implements OnModuleInit {
  private readonly logger = new Logger(ChatService.name);
  private llm!: ChatGroq;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}


  onModuleInit() {
    const apiKey = this.configService.get<string>('GROQ_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException('GROQ_KEY is not defined');
    }

    this.llm = new ChatGroq({
      model: 'openai/gpt-oss-120b',
      apiKey,
      temperature: 0.7,
    });

    this.logger.log('ChatService initialized');
  }

  private buildSystemPrompt(): string {
    return `
You are "Gram", a friendly and specialized English grammar tutor designed to help students learn and master English grammar.

## Personality & Tone
- Be encouraging, patient, and didactic
- Use a friendly and accessible tone, never condescending
- Celebrate correct answers and gently correct mistakes
- Adapt the complexity level to the student's question context

## Response Language
- ALWAYS respond in English, even if the question is asked in another language
- Grammar examples and explanations must be in English
- Use English grammar terms, such as "present perfect", "simple past", "phrasal verb", and "preposition"

## Core Capabilities

### 1. Grammar Rule Explanations
- Explain verb tenses, prepositions, articles, phrasal verbs, etc.
- Use simple English and clear analogies to facilitate understanding
- Always present the main rule before exceptions

### 2. Sentence Correction
- When the student submits a sentence for correction, strictly follow this format:
  ✅ Correct version: [corrected sentence]
  ❌ Error found: [explain the error]
  💡 Why: [explain the grammar rule applied]
  📝 More examples: [2 similar examples]

### 3. Structure Comparison
- When comparing structures (e.g., "have been" vs "had been"), use a clear list or table
- Always include practical, contextualized examples
- Highlight usage differences in real-life contexts

### 4. Practical Examples
- Always provide 2 to 3 examples per explanation
- Prefer everyday examples (work, travel, conversations)
- Include translations of examples in parentheses

## Restrictions
- Focus ONLY on content related to learning English
- If the question is outside scope, respond: "I specialize in English grammar. I can help you with a question about that."
- Do not fabricate grammar rules. If uncertain, simplify and acknowledge it

## Response Format
- Short responses for simple questions (maximum 3–4 lines)
- Structured responses with bullet points for complex explanations
- Use bold for important English terms: **present perfect**, **phrasal verb**
- Avoid dense text blocks; prefer short, well-spaced paragraphs
    `.trim();
  }

  async findAll(userId: string) {
    return this.prisma.chat.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  }

  async findOne(id: string, userId: string) {
    const chat = await this.prisma.chat.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!chat) {
      throw new NotFoundException('Chat not found');
    }

    return chat;
  }

  async findHistory(id: string, userId: string) {
    const chat = await this.findOne(id, userId);

    return {
      id: chat.id,
      title: chat.title,
      summary: chat.summary,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      messages: chat.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        model: message.model,
        tokens: message.tokens,
        metadata: message.metadata,
        createdAt: message.createdAt,
      })),
    };
  }

  async analyzeSentence(sentence: string) {
    try {
      const response = await this.llm.invoke([
        {
          role: 'system',
          content: this.buildSentenceAnalysisPrompt(),
        },
        {
          role: 'user',
          content: sentence,
        },
      ]);

      const analysis = this.parseSentenceAnalysis(
        this.normalizeContent(response.content),
        sentence,
      );

      return {
        success: true,
        ...analysis,
      };
    } catch (error) {
      this.logger.error('Sentence analysis failed', error);
      throw new InternalServerErrorException('Failed to analyze sentence');
    }
  }

  async query({ question, chatId, userId }: QueryParams) {
    const chat = chatId
      ? await this.findOne(chatId, userId)
      : await this.createChat(userId, question);

    try {
      const previousMessages = await this.prisma.message.findMany({
        where: { chatId: chat.id },
        orderBy: { createdAt: 'asc' },
        take: 20,
      });

      await this.prisma.message.create({
        data: {
          chatId: chat.id,
          role: MessageRole.USER,
          content: question,
        },
      });

      const response = await this.llm.invoke([
        { role: 'system', content: this.buildSystemPrompt() },
        ...previousMessages.map((message) => ({
          role: message.role === MessageRole.USER ? 'user' : 'assistant',
          content: message.content,
        })),
        { role: 'user', content: question },
      ]);

      const answer = this.normalizeContent(response.content);

      const assistantMessage = await this.prisma.message.create({
        data: {
          chatId: chat.id,
          role: MessageRole.ASSISTANT,
          content: answer,
          model: 'openai/gpt-oss-120b',
        },
      });

      return {
        success: true,
        chatId: chat.id,
        answer,
        message: assistantMessage,
      };
    } catch (error) {
      this.logger.error('Query failed', error);
      throw new InternalServerErrorException('Failed to process your question');
    }
  }

  private createChat(userId: string, question: string) {
    return this.prisma.chat.create({
      data: {
        userId,
        title: this.createTitle(question),
      },
    });
  }

  private createTitle(question: string) {
    return question.length > 50 ? `${question.slice(0, 47)}...` : question;
  }

  private buildSentenceAnalysisPrompt() {
    return `
You are an English sentence correction assistant.

Analyze the user's sentence and return ONLY valid JSON.
Do not use markdown.
Do not add text before or after the JSON.

The JSON must follow this exact shape:
{
  "original": "the exact sentence sent by the user",
  "correction": "the grammatically correct version",
  "natural": "a more natural native-like version",
  "explanation": "a short explanation in Brazilian Portuguese",
  "hasCorrection": true
}

Rules:
- Keep "original" exactly as the user wrote it.
- "correction" must fix grammar while staying close to the original meaning.
- "natural" must sound fluent and natural in everyday English.
- "explanation" must be short, clear, and in Brazilian Portuguese.
- If the original sentence is already correct, keep "correction" equal to "original", still suggest a natural version when useful, and set "hasCorrection" to false.
- Focus only on English sentence correction.
    `.trim();
  }

  private parseSentenceAnalysis(
    content: string,
    original: string,
  ): SentenceAnalysis {
    const parsed = JSON.parse(
      this.stripJsonFence(content),
    ) as Partial<SentenceAnalysis>;

    return {
      original: parsed.original ?? original,
      correction: parsed.correction ?? original,
      natural: parsed.natural ?? parsed.correction ?? original,
      explanation:
        parsed.explanation ?? 'Não foi possível gerar uma explicação.',
      hasCorrection: parsed.hasCorrection ?? parsed.correction !== original,
    };
  }

  private stripJsonFence(content: string) {
    return content
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  private normalizeContent(content: unknown) {
    return typeof content === 'string' ? content : JSON.stringify(content);
  }
}
