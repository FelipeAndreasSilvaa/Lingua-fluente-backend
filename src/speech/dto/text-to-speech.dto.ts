// dto/text-to-speech.dto.ts
import { IsBoolean, IsOptional, IsString, MaxLength, Matches } from 'class-validator';

export class TextToSpeechDto {
  @IsString()
  @MaxLength(500) 
  text: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}-[A-Z]{2}$/) 
  lang?: string;

  @IsOptional()
  @IsBoolean()
  slow?: boolean;
}