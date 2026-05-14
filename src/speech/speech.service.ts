import { BadGatewayException, Injectable } from '@nestjs/common';

type AudioOptions = {
  lang?: string;
  slow?: boolean;
};

@Injectable()
export class SpeechService {
  private readonly maxChunkLength = 180;

  async textToSpeech(text: string, options: AudioOptions = {}) {
    const chunks = this.splitText(text);
    const audioBuffers: Buffer[] = [];
  
    // Processa em sequência, não em paralelo
    for (const chunk of chunks) {
      audioBuffers.push(await this.fetchAudio(chunk, options));
    }
  
    return Buffer.concat(audioBuffers);
  }

  private async fetchAudio(text: string, options: AudioOptions) {
    const url = this.buildAudioUrl(text, options);
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new BadGatewayException('Failed to generate audio');
    }

    return Buffer.from(await response.arrayBuffer());
  }

  private buildAudioUrl(text: string, options: AudioOptions) {
    const params = new URLSearchParams({
      ie: 'UTF-8',
      q: text,
      tl: options.lang ?? 'en-US',
      client: 'tw-ob',
      ttsspeed: options.slow ? '0.5' : '1',
    });

    return `https://translate.google.com/translate_tts?${params.toString()}`;
  }

  private splitText(text: string) {
    const normalized = text.trim().replace(/\s+/g, ' ');
    const words = normalized.split(' ');
    const chunks: string[] = [];
    let currentChunk = '';

    for (const word of words) {
      const nextChunk = currentChunk ? `${currentChunk} ${word}` : word;

      if (nextChunk.length > this.maxChunkLength && currentChunk) {
        chunks.push(currentChunk);
        currentChunk = word;
      } else {
        currentChunk = nextChunk;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk);
    }

    return chunks;
  }
}
